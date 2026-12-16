'use strict';
// Account-scoped WhatsApp pairing and read adapter. No send/logout/mark-read methods.
const fs=require('node:fs'),path=require('node:path'),{spawn,execFile}=require('node:child_process');
const {STORE,authorizePersonalWhatsApp,readCommand,projectRead,fail}=require('./personal-whatsapp-domain.cjs');
const BIN='/root/go/bin/wacli';
function qrEncoder(value){
 let qr;for(const candidate of ['qrcode','/usr/lib/node_modules/openclaw/node_modules/qrcode','../src-tauri/whatsapp-service/node_modules/qrcode']){try{qr=require(candidate);break;}catch{}}
 if(!qr)throw Error('qr_encoder_unavailable');
 return qr.toDataURL(value,{errorCorrectionLevel:'M',margin:2,width:320});
}
function readRunner(store,args){
 return new Promise((resolve,reject)=>execFile(BIN,['--store',store,'--read-only','--json','--timeout','20s',...args],{timeout:22000,maxBuffer:2*1024*1024,env:{...process.env,WACLI_STORE_DIR:store,WACLI_READONLY:'1'}},(error,out)=>{
  if(error)return reject(Object.assign(Error('WhatsApp não respondeu à leitura · a conta não foi alterada'),{status:502}));
  try{const payload=JSON.parse(out);if(payload.success!==true)throw Error('read_failed');resolve(payload.data);}catch{reject(Object.assign(Error('resposta inválida do WhatsApp'),{status:502}));}
 }));
}
function createPersonalWhatsAppManager({store=STORE,spawnProcess=spawn,runner=readRunner,encodeQr=qrEncoder,now=Date.now,timers={setTimeout,clearTimeout}}={}){
 let child=null,startWork=null,qr=null,qrVersion=0,qrCount=0,phase='disconnected',lastError=null,pairingTimer=null,lastStatus=null,lastStatusAt=0,connected=false;
 const ensureStore=()=>{fs.mkdirSync(store,{recursive:true,mode:0o700});const stat=fs.lstatSync(store);if(!stat.isDirectory()||stat.isSymbolicLink())fail('destino protegido de WhatsApp inválido',503);fs.chmodSync(store,0o700);};
 const exists=()=>{try{return fs.lstatSync(store).isDirectory()&&!fs.lstatSync(store).isSymbolicLink();}catch{return false;}};
 const clearQr=()=>{qr=null;qrVersion++;};
 function close(){clearQr();if(pairingTimer)timers.clearTimeout(pairingTimer);pairingTimer=null;if(child){const current=child;child=null;current.kill('SIGTERM');}connected=false;}
 async function authStatus(force=false){
  if(!exists()||!fs.existsSync(path.join(store,'session.db'))||!fs.existsSync(path.join(store,'wacli.db')))return {authenticated:false};
  if(!force&&lastStatus&&now()-lastStatusAt<3000)return lastStatus;
  const data=await runner(store,['auth','status']);lastStatus={authenticated:data?.authenticated===true,phone:typeof data?.phone==='string'?data.phone:null};lastStatusAt=now();return lastStatus;
 }
 async function snapshot(){
  const auth=await authStatus();
  const authenticated=auth.authenticated===true;
  const activeQr=qr&&qr.expiresAt>now()&&!authenticated?qr:null;
  const phone=auth.phone?auth.phone.replace(/\d(?=\d{4})/g,'•'):null;
  return {profileId:'nati',accountLabel:'WhatsApp de Nati',authenticated,connected:authenticated&&connected,syncActive:authenticated&&!!child,phase:authenticated?(connected?'connected':child?'connecting':'offline'):activeQr?'awaiting_scan':child?'pairing':lastError?'error':'disconnected',phoneMasked:phone,qr:activeQr?{dataUrl:activeQr.dataUrl,expiresAt:new Date(activeQr.expiresAt).toISOString()}:null,error:lastError,readEnabled:authenticated,sendEnabled:false,automationActive:false};
 }
 async function start(){
  if(child||startWork)return startWork?startWork:snapshot();
  startWork=(async()=>{
   ensureStore();lastError=null;phase='starting';qrCount=0;clearQr();
   const auth=await authStatus(true);
   const env={...process.env,WACLI_STORE_DIR:store};delete env.WACLI_READONLY;
   const current=spawnProcess(BIN,['--store',store,'--events','auth','--qr-format','text','--follow','--download-media=false','--history-days','30','--history-max-per-chat','100'],{stdio:['ignore','ignore','pipe'],env});
   child=current;let buffer='';
   async function event(record){
    if(child!==current)return;
    if(record.event==='qr_code'){
     const code=record.data?.code;if(typeof code!=='string'||code.length<16||code.length>4096)return;
     const version=++qrVersion;qrCount++;const expiresAt=now()+(qrCount===1?55000:18000);phase='pairing';
     try{const dataUrl=await encodeQr(code);if(child===current&&version===qrVersion&&expiresAt>now())qr={dataUrl,expiresAt};}catch{lastError='não foi possível mostrar o QR do WhatsApp';clearQr();}
    }else if(record.event==='connected'){
     connected=true;phase='connected';clearQr();lastStatus=null;if(pairingTimer)timers.clearTimeout(pairingTimer);pairingTimer=null;
    }else if(record.event==='disconnected'){
     connected=false;phase='offline';clearQr();lastStatus=null;
    }else if(record.event==='error'){
     // Never reflect provider payloads or pairing secrets into logs/messages.
     lastError='o pareamento não foi concluído · prepare um novo QR quando esta tentativa encerrar';phase='error';clearQr();
    }
   }
   current.stderr?.on('data',chunk=>{
    buffer+=String(chunk);if(buffer.length>32768){buffer='';return;}
    for(let index;(index=buffer.indexOf('\n'))!==-1;){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);try{void event(JSON.parse(line));}catch{/* Non-event diagnostics are discarded, never logged. */}}
   });
   current.once('error',()=>{if(child!==current)return;child=null;connected=false;clearQr();phase='error';lastError='não foi possível iniciar o conector WhatsApp';if(pairingTimer)timers.clearTimeout(pairingTimer);pairingTimer=null;});
   current.once('exit',()=>{if(child!==current)return;child=null;connected=false;clearQr();lastStatus=null;if(pairingTimer)timers.clearTimeout(pairingTimer);pairingTimer=null;phase='offline';});
   if(!auth.authenticated){pairingTimer=timers.setTimeout(()=>{if(child===current&&!connected){lastError='o QR expirou · prepare um novo pareamento';close();phase='error';}},180000);pairingTimer?.unref?.();}
   return snapshot();
  })();
  try{return await startWork;}finally{startWork=null;}
 }
 async function read(input){const auth=await authStatus();if(!auth.authenticated)fail('conecte o WhatsApp de Nati antes de ler conversas',409);return {profileId:'nati',source:'WhatsApp · conta Nati',observedAt:new Date(now()).toISOString(),items:projectRead(input.action,await runner(store,readCommand(input))),sendEnabled:false};}
 return {status:snapshot,start,read,close};
}
function createPersonalWhatsAppApi({verify,readProfile,owner,manager=createPersonalWhatsAppManager(),manageExit=true}={}){
 let services;
 function service(){if(services)return services;const {initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='personal-whatsapp')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'personal-whatsapp'),auth=getAuth(app),db=getFirestore(app);return services={verify:t=>auth.verifyIdToken(t,true),profile:async()=>{const d=await db.doc('workspaces/felipe_dutra/pulso_client_profiles/nati').get();return d.exists?d.data():null;},owner:()=>auth.getUserByEmail('felipemachadodutra@gmail.com')};}
 if(manageExit)process.once('exit',()=>manager.close());
 return async(req,res,pathname)=>{
  if(pathname.replace(/\/$/,'')!=='/api/pulso/personal-whatsapp')return false;
  const send=(status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'});res.end(JSON.stringify(value));};
  try{
   if(req.method!=='POST')fail('método indisponível',405);
   const token=req.headers?.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)fail('sessão não confirmada',401);
   let user;try{user=await(verify||service().verify)(token);}catch{fail('sessão não confirmada',401);}
   const profile=await(readProfile||service().profile)(),profileId=req.headers?.['x-pulso-client-profile'];
   const ownerUser=user.email==='felipemachadodutra@gmail.com'?await(owner||service().owner)():null;
   authorizePersonalWhatsApp(user,profile,profileId,ownerUser);
   let raw='',bytes=0;for await(const chunk of req){bytes+=Buffer.byteLength(chunk);if(bytes>4096)fail('pedido acima do limite',413);raw+=chunk;}
   let input;try{input=JSON.parse(raw||'{}');}catch{fail('pedido inválido',400);}
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['action','query','jid','limit'].includes(k)))fail('use apenas as ações próprias desta conexão',400);
   if(input.action==='status')send(200,await manager.status());
   else if(input.action==='pair-start')send(200,await manager.start());
   else if(['chats','messages'].includes(input.action)){readCommand(input);send(200,await manager.read(input));}
   else fail('ação indisponível · envio não habilitado',405);
  }catch(error){send(error.status||503,{error:error.status?error.message:'não foi possível acessar o conector WhatsApp de Nati'});}
  return true;
 };
}
module.exports={createPersonalWhatsAppApi,createPersonalWhatsAppManager,readRunner,qrEncoder};
