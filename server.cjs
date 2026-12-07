'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const scopes = 'user-read-playback-state user-modify-playback-state user-read-currently-playing user-read-private playlist-read-private playlist-read-collaborative user-library-read';
const routes = {GET: /^\/(me\/player(?:\/devices)?|search|me\/playlists|me\/tracks)$/, PUT: /^\/me\/player(?:\/(play|pause|shuffle|repeat|volume))?$/, POST: /^\/me\/player\/(next|previous)$/};
const random = () => crypto.randomBytes(32).toString('base64url');

function tone() {
  const rate = 16000, samples = rate * 2, wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  for (let n = 0; n < samples; n++) wav.writeInt16LE(Math.round(4000 * Math.sin(2 * Math.PI * 440 * n / rate) * Math.min(1, n / 400, (samples - n) / 400)), 44 + n * 2);
  return wav;
}

function createServer({clientId, clientSecret, origin, request = fetch, root = __dirname}) {
  const publicUrl = new URL(origin);
  if (publicUrl.origin !== origin || (publicUrl.protocol !== 'https:' && !(publicUrl.protocol === 'http:' && publicUrl.hostname === '127.0.0.1'))) throw Error('PUBLIC_ORIGIN must be an HTTPS origin or http://127.0.0.1:PORT');
  if (!clientId || !clientSecret) throw Error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET');
  const redirect = origin + '/callback', sessions = new Map(), secure = publicUrl.protocol === 'https:' ? '; Secure' : '';
  const json = (res, code, value) => { res.writeHead(code, {'Content-Type':'application/json'}); res.end(JSON.stringify(value)); };
  const go = (res, url) => { res.writeHead(302, {Location:url}); res.end(); };
  const fail = (res, code, message) => json(res, code, {error:{message}});
  async function exchange(params) {
    const response = await request('https://accounts.spotify.com/api/token', {method:'POST', headers:{Authorization:'Basic '+Buffer.from(clientId+':'+clientSecret).toString('base64'), 'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(params), signal:AbortSignal.timeout(10000)});
    const result = await response.json();
    if (!response.ok || !result.access_token) throw Error('Spotify authorization failed; sign in again.');
    return {...result, expires:Date.now()+result.expires_in*1000};
  }
  async function refresh(session) {
    if (!session.refresh) session.refresh = exchange({grant_type:'refresh_token', refresh_token:session.token.refresh_token}).then(result => { session.token = {...result, refresh_token:result.refresh_token||session.token.refresh_token}; }).finally(()=>{session.refresh=null;});
    await session.refresh;
  }
  const audio = tone();
  return http.createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','no-referrer'); res.setHeader('X-Frame-Options','DENY');
    try {
      const url = new URL(req.url, origin), pathname = url.pathname, method = req.method;
      const sid = /(?:^|;\s*)music_session=([\w-]+)/.exec(req.headers.cookie||'')?.[1];
      let session = sessions.get(sid);
      if (session && session.until < Date.now()) { sessions.delete(sid); session=null; }
      if (method==='GET' && pathname==='/login') {
        for (const [key,value] of sessions) if (value.until < Date.now()) sessions.delete(key);
        if (sessions.size>=500) return fail(res,503,'Too many sessions. Try again later.');
        const id=random(), state=random(), verifier=random();
        if (sid) sessions.delete(sid);
        sessions.set(id,{state,verifier,until:Date.now()+600000});
        res.setHeader('Set-Cookie',`music_session=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure}`);
        return go(res,'https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirect,scope:scopes,state,code_challenge_method:'S256',code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url')}));
      }
      if (method==='GET' && pathname==='/callback') {
        if (!session?.state || session.state!==url.searchParams.get('state') || !url.searchParams.get('code')) return fail(res,400,'Authorization denied or expired. Return to the controller and sign in again.');
        const verifier=session.verifier; delete session.state; delete session.verifier;
        session.token=await exchange({grant_type:'authorization_code',code:url.searchParams.get('code'),redirect_uri:redirect,code_verifier:verifier});
        session.until=Date.now()+86400000; return go(res,'/');
      }
      if (method==='GET' && pathname==='/api/session') return json(res,200,{signedIn:!!session?.token,redirect});
      if (pathname.startsWith('/api/')) {
        if (req.headers['x-music-remote']!=='1' || (req.headers.origin && req.headers.origin!==origin)) return fail(res,403,'Invalid request');
        if (method==='POST' && pathname==='/api/logout') { sessions.delete(sid); res.setHeader('Set-Cookie',`music_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`); return json(res,200,{}); }
        if (!session?.token) return fail(res,401,'Sign in first.');
        const endpoint=pathname.slice(4);
        if (!routes[method]?.test(endpoint)) return fail(res,404,'Unsupported Spotify endpoint');
        let body;
        if (method==='PUT') { let chunks='', size=0; for await (const chunk of req) { size+=chunk.length; if(size>16384) return fail(res,413,'Request too large'); chunks+=chunk; } if(chunks) { try {body=JSON.stringify(JSON.parse(chunks));} catch {return fail(res,400,'Invalid JSON');} } }
        if (Date.now()>=session.token.expires-60000) await refresh(session);
        const send=()=>request('https://api.spotify.com/v1'+endpoint+url.search,{method,headers:{Authorization:'Bearer '+session.token.access_token,...(body?{'Content-Type':'application/json'}:{})},body,signal:AbortSignal.timeout(10000)});
        let response=await send(); if(response.status===401) {await refresh(session); response=await send();}
        if(response.headers.get('Retry-After')) res.setHeader('Retry-After',response.headers.get('Retry-After'));
        res.writeHead(response.status,{'Content-Type':'application/json'}); return res.end(await response.text());
      }
      if (method==='GET' && pathname==='/test-tone.wav') {res.writeHead(200,{'Content-Type':'audio/wav','Content-Length':audio.length}); return res.end(audio);}
      if (method==='GET' && ['/','/index.html','/app.js','/audio.js','/test-audio.html'].includes(pathname)) {
        const file=pathname==='/'?'index.html':pathname.slice(1), html=file.endsWith('.html');
        let content=fs.readFileSync(path.join(root,file),'utf8');
        if(file==='index.html') content=content.replace('<html lang="en">','<html lang="en" data-server="true">');
        res.writeHead(200,{'Content-Type':html?'text/html; charset=utf-8':'application/javascript; charset=utf-8'}); return res.end(content);
      }
      return fail(res,404,'Not found');
    } catch { if(!res.headersSent) fail(res,502,'Request failed. Check server configuration or sign in again.'); else res.end(); }
  });
}
module.exports={createServer,tone};
if(require.main===module) {
  const origin=process.env.PUBLIC_ORIGIN||'http://127.0.0.1:8765';
  const port=Number(process.env.PORT||8765);
  createServer({origin,clientId:process.env.SPOTIFY_CLIENT_ID,clientSecret:process.env.SPOTIFY_CLIENT_SECRET}).listen(port,'127.0.0.1',()=>console.log('Music Remote listening on 127.0.0.1:'+port+'; public URL '+origin));
}

