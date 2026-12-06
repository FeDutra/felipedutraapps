const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createStaticServer}=require('./preview-static.cjs');
test('compiled preview serves export only and retains private boundary',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pulso-static-')),root=path.join(tmp,'out');fs.mkdirSync(root);fs.mkdirSync(path.join(root,'pulso','live'),{recursive:true});fs.mkdirSync(path.join(root,'_next','static'),{recursive:true});
 fs.writeFileSync(path.join(root,'pulso','live','index.html'),'<h1>canary</h1>');fs.writeFileSync(path.join(root,'_next','static','hash.js'),'const canary=true;');fs.writeFileSync(path.join(tmp,'private.txt'),'PRIVATE');fs.symlinkSync(path.join(tmp,'private.txt'),path.join(root,'escape.txt'));fs.writeFileSync(path.join(root,'.env'),'PRIVATE');
 const server=createStaticServer(root);await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  let r=await fetch(base+'/pulso/live/');assert.equal(r.status,200);assert.match(await r.text(),/canary/);assert.equal(r.headers.get('cache-control'),'no-store');
  r=await fetch(base+'/_next/static/hash.js');assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/immutable/);assert.equal(r.headers.get('content-encoding'),'gzip');assert.match(await r.text(),/canary/);
  for(const p of ['/escape.txt','/.env','/missing/','/%2e%2e/private.txt','/%E0%A4%A']){r=await fetch(base+p);assert.ok([400,404].includes(r.status),p);assert.doesNotMatch(await r.text(),/PRIVATE/);}
  r=await fetch(base+'/pulso/live/',{method:'HEAD'});assert.equal(r.status,200);assert.equal(await r.text(),'');
  r=await fetch(base+'/pulso/live/',{method:'POST'});assert.equal(r.status,405);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(tmp,{recursive:true,force:true});}
});
