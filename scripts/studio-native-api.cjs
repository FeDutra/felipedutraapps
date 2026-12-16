const fs=require('node:fs/promises'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto'),{spawn}=require('node:child_process');
const ROOT='/api/miniapps/studio-native';let active=false;
function createStudioNativeApi({verify,stateDir=path.resolve(__dirname,'../.preview-private/native')}={}){let verifier=verify;return async(req,res,pathname)=>{
 if(pathname!==ROOT)return false;
 const send=(s,v)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(v));};
 let occupied=false;try{
  const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token){send(401,{error:'sessão necessária'});return true;}
  if(!verifier){const {initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='native-private')||initializeApp({projectId:'felipedutraapps'},'native-private');verifier=async t=>(await getAuth(app).verifyIdToken(t)).uid;}
  const verifiedOwner=await verifier(token);const owner=req.pulsoAccess?.dataOwnerUid||verifiedOwner;let bytes=0,parts=[];for await(const p of req){bytes+=p.length;if(bytes>48*1024*1024)throw Error('pacote acima de 48 MiB');parts.push(p);}const r=JSON.parse(Buffer.concat(parts));
  if(!owner||typeof r.contextId!=='string'||!r.contextId||typeof r.projectId!=='string'||!r.projectId||typeof r.revision!=='string'||!r.revision||! /^[a-f0-9-]{36}$/.test(r.requestId||''))throw Error('escopo incompleto');
  const scope=createHash('sha256').update(JSON.stringify([owner,r.contextId,r.projectId])).digest('hex');const dir=path.join(stateDir,scope,r.requestId),fingerprint=createHash('sha256').update(JSON.stringify(r)).digest('hex');
  await fs.mkdir(dir,{recursive:true,mode:0o700});let saved;try{saved=JSON.parse(await fs.readFile(path.join(dir,'receipt.json')));}catch{}
  if(saved){if(saved.fingerprint!==fingerprint)throw Error('mesmo pedido com outro conteúdo');if(saved.state==='completed'){send(200,JSON.parse(await fs.readFile(path.join(dir,'result.json'))));return true;}throw Error('pedido anterior precisa de conferência · não será repetido');}
  if(active)throw Error('motor ocupado · aguarde');active=true;occupied=true;
  await fs.writeFile(path.join(dir,'receipt.json'),JSON.stringify({fingerprint,state:'running',owner,contextId:r.contextId,projectId:r.projectId,revision:r.revision}),{mode:0o600});
  const output=await new Promise((resolve,reject)=>{const p=spawn('python3',[path.join(__dirname,'studio-native-worker.py'),dir],{stdio:['pipe','pipe','pipe'],detached:true});const chunks=[];let count=0;const stop=()=>{try{process.kill(-p.pid,'SIGTERM');}catch{}};const timer=setTimeout(stop,240000);p.stdout.on('data',c=>{count+=c.length;if(count>100*1024*1024)stop();else chunks.push(c);});p.stderr.resume();p.on('error',reject);p.on('close',code=>{clearTimeout(timer);try{const result=JSON.parse(Buffer.concat(chunks));if(code||result.error)reject(Error(result.error||'motor não concluiu'));else resolve(result);}catch(e){reject(e);}});p.stdin.end(JSON.stringify(r));});
  const result={...output,requestId:r.requestId,projectId:r.projectId,revision:r.revision};await fs.writeFile(path.join(dir,'result.json'),JSON.stringify(result),{mode:0o600});await fs.writeFile(path.join(dir,'receipt.json'),JSON.stringify({fingerprint,state:'completed',owner,contextId:r.contextId,projectId:r.projectId,revision:r.revision}),{mode:0o600});send(200,result);
 }catch(e){send(400,{error:/Firebase|token|credential/i.test(e.message)?'sessão não confirmada':e.message});}finally{if(occupied)active=false;}return true;
};}
module.exports={createStudioNativeApi};
