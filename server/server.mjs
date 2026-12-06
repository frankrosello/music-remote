import http from 'node:http';
import {readdir,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.env.MUSIC_DIR||'./music');
const port=Number(process.env.PORT||8080);
const origin=process.env.FRONTEND_ORIGIN||'https://frankrosello.github.io';
const types={'.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.wav':'audio/wav','.aac':'audio/aac','.flac':'audio/flac'};
async function tracks(){return (await readdir(root,{withFileTypes:true})).filter(f=>f.isFile()&&types[path.extname(f.name).toLowerCase()]).map(f=>({id:Buffer.from(f.name).toString('base64url'),title:path.parse(f.name).name}));}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Vary','Origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  const json=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(value))};
  try {
    if(!['GET','HEAD'].includes(req.method))return json(405,{error:'Method not allowed'});
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/health')return json(200,{ok:true,mode:'authorized-local-audio',spotifyAudio:false});
    if(url.pathname==='/tracks')return json(200,{tracks:await tracks()});
    const m=/^\/audio\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if(!m)return json(404,{error:'Not found'});
    const entry=(await tracks()).find(t=>t.id===m[1]);if(!entry)return json(404,{error:'Track not found'});
    const file=path.join(root,Buffer.from(entry.id,'base64url').toString());
    const {size}=await stat(file);
    const headers={'Content-Type':types[path.extname(file).toLowerCase()],'Accept-Ranges':'bytes'};
    let start=0,end=size-1,code=200;
    if(req.headers.range){const r=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!r||(!r[1]&&!r[2])||!size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}if(!r[1]){start=Math.max(0,size-Number(r[2]));}else{start=Number(r[1]);if(r[2])end=Math.min(end,Number(r[2]));}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}code=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;}
    headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(code,headers);if(req.method==='HEAD'||!size)return res.end();const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch(e){if(!res.headersSent)json(500,{error:'Audio service unavailable'});else res.destroy();}
});
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Music server listening on '+port));
