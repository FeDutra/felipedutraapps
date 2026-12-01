'use strict';
// Narrow OAuth callback. Tokens are exchanged/stored by Postiz, never here.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const PREFIX='/pulso-trama',ORIGIN='https://atendimento.72-62-105-195.nip.io';
const CALLBACK=PREFIX+'/integrations/social/instagram-standalone';
const COOKIE='__Secure-pulso_trama_oauth';
const HANDLES=['felipedutra____','musicaocre','ladoesquerdodocerebro'];
const hash=s=>createHash('sha256').update(s).digest('hex');
const opaque=()=>randomBytes(32).toString('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const normal=s=>String(s||'').replace(/^https?:\/\/(www\.)?instagram\.com\//,'').replace(/^@/,'').replace(/\/$/,'').toLowerCase();
async function atomic(file,data){await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});const tmp=file+'.'+opaque()+'.tmp';await fs.writeFile(tmp,JSON.stringify(data,null,2),{mode:0o600});await fs.rename(tmp,file);}
// Fixed local service transport. Keep external egress/proxy policy untouched.
function localRequest(url,{method='GET',headers={},body,timeout=45000}={}){
 return new Promise((resolve,reject)=>{
  const u=new URL(url);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password)return reject(Error('somente serviço loopback'));
  const req=http.request(u,{method,headers:{...headers,...(body?{'Content-Length':Buffer.byteLength(body)}:{})}},res=>{
   let raw='';res.setEncoding('utf8');res.on('data',chunk=>{raw+=chunk;if(raw.length>2e6)req.destroy(Error('resposta acima do limite'));});res.on('error',reject);
   res.on('end',()=>resolve({status:res.statusCode,ok:res.statusCode>=200&&res.statusCode<300,json:async()=>JSON.parse(raw)}));
  });req.setTimeout(timeout,()=>req.destroy(Error('serviço local sem resposta')));req.on('error',reject);req.end(body);
 });
}
function createBridge({dir,api='http://127.0.0.1:4017/api',timeout=45000}={}){
 dir=dir||'/root/.openclaw/workspace/labs/trama-postiz-v1/oauth-private';
 const pendingFile=s=>path.join(dir,'pending',hash(s)+'.json');
 const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
 async function init(handle,key){
  if(!HANDLES.includes(handle))throw Error('perfil fora do mandato');
  const r=await localRequest(api+'/public/v1/social/instagram-standalone',{headers:{Authorization:key},timeout});
  if(!r.ok)throw Error('Postiz não gerou autorização: '+r.status);
  const data=await r.json(),url=new URL(data.url),state=url.searchParams.get('state');
  if(url.origin!=='https://www.instagram.com'||url.pathname!=='/oauth/authorize'||url.searchParams.get('client_id')!=='2015713242470441'||url.searchParams.get('redirect_uri')!==ORIGIN+CALLBACK||!state)throw Error('destino OAuth divergente');
  const token=opaque(),record={state,handle,start:token,url:url.href,expires:Date.now()+25*60*1000,status:'pending'};
  await atomic(pendingFile(state),record);await atomic(path.join(dir,'starts',token+'.json'),{state});
  return {url:ORIGIN+PREFIX+'/start/'+token,handle};
 }
 function response(res,status,text){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});res.end(text);}
 function redirect(res,url,cookie){res.writeHead(303,{Location:url,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',...(cookie?{'Set-Cookie':cookie}:{})});res.end();}
 async function handler(req,res){
  try{
   if(req.method!=='GET')return response(res,405,'método indisponível');
   if(req.url.length>8192)return response(res,414,'endereço inválido');
   const u=new URL(req.url,ORIGIN),p=u.pathname;
   if(p===PREFIX+'/health')return response(res,200,'TRAMA OAuth callback disponível');
   const start=p.match(/^\/pulso-trama\/start\/([a-f0-9]{64})$/);
   if(start){
    const link=await read(path.join(dir,'starts',start[1]+'.json')),f=pendingFile(link.state),r=await read(f);
    if(r.status!=='pending'||r.expires<Date.now())return response(res,410,'link expirado ou já aberto');
    const nonce=opaque();r.cookieHash=hash(nonce);r.status='opened';await atomic(f,r);
    return redirect(res,r.url,COOKIE+'='+nonce+'; Secure; HttpOnly; SameSite=Lax; Path=/pulso-trama/; Max-Age=1500');
   }
   const result=p.match(/^\/pulso-trama\/result\/([a-f0-9]{64})$/);
   if(result){const r=await read(path.join(dir,'receipts',result[1]+'.json'));return response(res,200,r.status==='connected'?'TRAMA · @'+r.profile+' conectado. Nenhum conteúdo publicado. Pode voltar à PULSO.':'TRAMA · conexão não confirmada ('+r.status+'). Volte à PULSO para conferir. Nenhum conteúdo publicado.');}
   if(p!==CALLBACK)return response(res,404,'não encontrado');
   const state=u.searchParams.get('state'),code=u.searchParams.get('code');
   if(!state||state.length>160)return response(res,400,'estado inválido');
   const file=pendingFile(state),r=await read(file);
   const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));
   const nonce=cookie?.slice(COOKIE.length+1);
   if(r.expires<Date.now()||!nonce||!equal(hash(nonce),r.cookieHash))return response(res,403,'sessão de autorização inválida');
   if(r.status!=='opened')return response(res,409,'retorno já processado; confira a PULSO');
   if(!code||u.searchParams.has('error'))return response(res,400,'autorização não concedida');
   // Exclusive creation protects concurrent callback delivery. Never retry a consumed code.
   let lock;try{lock=await fs.open(file+'.consumed','wx',0o600);await lock.close();}catch(e){if(e.code==='EEXIST')return response(res,409,'retorno já processado');throw e;}
   const receiptId=opaque();r.status='processing';r.receipt=receiptId;delete r.url;await atomic(file,r);
   const receipt={at:new Date().toISOString(),expectedProfile:r.handle,status:'uncertain',publicationAttempted:false};
   await atomic(path.join(dir,'receipts',receiptId+'.json'),receipt);
   try{
    const out=await localRequest(api+'/integrations/social-connect/instagram-standalone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state,code,timezone:'180'}),timeout});
    receipt.httpStatus=out.status;
    let data={};try{data=await out.json();}catch{}
    if(out.ok&&data.id){receipt.integrationId=data.id;receipt.profile=normal(data.profile||data.username);receipt.status=receipt.profile===r.handle?'connected':'identity-mismatch';}
    else if(!out.ok){receipt.status='rejected';receipt.errorType='provider-or-scopes';}
   }catch{receipt.status='uncertain';}
   await atomic(path.join(dir,'receipts',receiptId+'.json'),receipt);r.status=receipt.status;await atomic(file,r);
   return redirect(res,PREFIX+'/result/'+receiptId,COOKIE+'=; Secure; HttpOnly; SameSite=Lax; Path=/pulso-trama/; Max-Age=0');
  }catch(e){response(res,e.code==='ENOENT'?404:500,'Não foi possível confirmar este retorno. Consulte a PULSO.');}
 }
 return {handler,init};
}
module.exports={createBridge,ORIGIN,CALLBACK};
if(require.main===module){
 const bridge=createBridge();
 if(process.argv[2]==='init'){
  fs.readFile('/root/.openclaw/secrets/trama-postiz.json','utf8').then(JSON.parse).then(c=>bridge.init(process.argv[3],c.apiKey)).then(data=>process.stdout.write(JSON.stringify(data))).catch(()=>{process.stderr.write('Falha ao iniciar autorização; valores privados omitidos.\n');process.exitCode=1;});
 }else{http.createServer(bridge.handler).listen(4018,'127.0.0.1',()=>process.stdout.write('TRAMA OAuth callback em loopback4018\n'));}
}
