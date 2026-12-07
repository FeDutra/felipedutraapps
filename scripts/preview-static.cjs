'use strict';
// Static export only. No APIs, private files, fallbacks to source or directory listing.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.pdf':'application/pdf','.wasm':'application/wasm'};
function createStaticServer(root){
 const base=fs.realpathSync(root);
 return http.createServer((req,res)=>{
  const fail=code=>{res.writeHead(code,{'cache-control':'no-store','x-content-type-options':'nosniff'});res.end();};
  if(!['GET','HEAD'].includes(req.method))return fail(405);
  let name;try{name=decodeURIComponent(new URL(req.url,'http://static').pathname);}catch{return fail(400);}
  if(name.includes('\0')||name.includes('\\')||name.split('/').some(x=>x==='..'||x.startsWith('.')))return fail(404);
  let file=path.resolve(base,'.'+name);
  try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');file=fs.realpathSync(file);}catch{return fail(404);}
  if(!file.startsWith(base+path.sep))return fail(404);
  const mime=MIME[path.extname(file)];if(!mime)return fail(404);
  const stat=fs.statSync(file);if(!stat.isFile())return fail(404);
  const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'')&&/^(text\/|application\/(javascript|json)|image\/svg)/.test(mime);
  res.writeHead(200,{'content-type':mime,'x-content-type-options':'nosniff','vary':'Accept-Encoding','cache-control':name.startsWith('/_next/static/')?'public, max-age=31536000, immutable':'no-store',...(gzip?{'content-encoding':'gzip'}:{'content-length':stat.size})});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());
  if(gzip){const zip=zlib.createGzip();zip.on('error',()=>res.destroy());stream.pipe(zip).pipe(res);}else stream.pipe(res);
 });
}
module.exports={createStaticServer};
if(require.main===module){const server=createStaticServer(path.resolve(__dirname,'../out'));server.listen(Number(process.env.PULSO_PREVIEW_INTERNAL_PORT),'127.0.0.1');process.on('SIGTERM',()=>server.close(()=>process.exit(0)));}
