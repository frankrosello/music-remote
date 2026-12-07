const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {createServer,tone}=require('./server.cjs');

test('generated audio is valid PCM WAV with nonzero samples',()=>{
  const wav=tone(); assert.equal(wav.toString('ascii',0,4),'RIFF'); assert.equal(wav.readUInt32LE(40),64000); assert.equal(wav.readUInt32LE(24),16000); assert.ok(wav.subarray(44).some(v=>v!==0));
});

test('OAuth state, cookies, refresh, playback allowlist and audio',async()=>{
  const calls=[];
  const request=async (url,options)=>{calls.push([url,options]);if(url.includes('/api/token'))return Response.json({access_token:'private-token',refresh_token:'private-refresh',expires_in:1});return new Response(null,{status:204});};
  const server=createServer({origin:'http://127.0.0.1:8765',clientId:'id',clientSecret:'secret',request});
  const base='http://127.0.0.1:8765';
  const fetch=(url,options={})=>new Promise(resolve=>{
    const req=Readable.from([]); req.url=new URL(url).pathname+new URL(url).search; req.method=options.method||'GET'; req.headers=Object.fromEntries(Object.entries(options.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));
    const headers=new Headers(); let status=200;
    const res={setHeader:(k,v)=>headers.set(k,v),writeHead:(code,values)=>{status=code;for(const [k,v] of Object.entries(values||{}))headers.set(k,v);},end:body=>resolve(new Response(status===204?null:body,{status,headers}))};
    server.emit('request',req,res);
  });
  try {
    const login=await fetch(base+'/login',{redirect:'manual'}), cookie=login.headers.get('set-cookie').split(';')[0], state=new URL(login.headers.get('location')).searchParams.get('state');
    assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
    assert.equal((await fetch(base+'/callback?code=c&state=wrong',{headers:{cookie}})).status,400);
    assert.equal((await fetch(base+'/callback?code=c&state='+state,{headers:{cookie},redirect:'manual'})).status,302);
    const headers={cookie,'X-Music-Remote':'1'};
    const session=await (await fetch(base+'/api/session',{headers})).json(); assert.deepEqual(session,{signedIn:true,redirect:'http://127.0.0.1:8765/callback'});
    assert.equal((await fetch(base+'/api/me/player/play',{method:'PUT',headers:{cookie}})).status,403);
    assert.equal((await fetch(base+'/api/me/player/play',{method:'PUT',headers})).status,204);
    assert.equal(calls[1][1].body.get('grant_type'),'refresh_token'); assert.equal(calls[2][1].headers.Authorization,'Bearer private-token');
    assert.equal((await fetch(base+'/api/me',{headers})).status,404);
    const audio=await fetch(base+'/test-tone.wav'); assert.equal(audio.headers.get('content-type'),'audio/wav'); assert.equal((await audio.arrayBuffer()).byteLength,64044);
    assert.equal((await fetch(base+'/api/logout',{method:'POST',headers})).status,200);
    assert.equal((await fetch(base+'/api/me/player',{headers})).status,401);
  } finally {server.close();}
});

