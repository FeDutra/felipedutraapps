// Private candidate: metadata only. OAuth tokens stay in the existing gog keyring.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFile}=require('node:child_process');
const {createPersonalConnectionsResolver,googleConnectionPlan,accountConsent}=require('./personal-connections-domain.cjs');
const bad=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const run=args=>new Promise((resolve,reject)=>execFile('/usr/local/bin/gog',['--json','--no-input',...args],{timeout:30000,maxBuffer:1024*1024},(err,out)=>{if(err)return reject(Object.assign(Error('a conexão não foi concluída · tente novamente pelo Google'),{status:502}));try{resolve(JSON.parse(out));}catch{reject(Error('invalid response'));}}));
function validate(input){
 const allowed=['email','label','provider','context','purpose'];
 if(!input||typeof input!=='object'||Object.keys(input).some(k=>!allowed.includes(k)))bad('guarde apenas dados da caixa, nunca senhas ou tokens');
 const email=String(input.email||'').trim().toLowerCase(),label=String(input.label||'').trim(),purpose=String(input.purpose||'').trim();
 if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||email.length>254||!label||label.length>100||purpose.length>1200)bad('confira e-mail, nome e orientação');
 if(!['google','imap'].includes(input.provider)||!['pessoal','institucional','suporte','financeiro'].includes(input.context))bad('tipo de caixa inválido');
 return {email,label,purpose,provider:input.provider,context:input.context};
}
function createMailConnectionsApi({verify,resolveAccount=createPersonalConnectionsResolver(),runner=run,root='/root/.openclaw/private/pulso-mail-connections',receiptReader}={}){
 let checker=verify;const locks=new Set(),pending=new Map();
 function filename(uid){return path.join(root,crypto.createHash('sha256').update(uid).digest('hex')+'.json');}
 const initial=scope=>({revision:0,accounts:[{email:scope.email,label:scope.name+' · pessoal',provider:'google',context:'pessoal',purpose:''}]});
 function read(scope){try{return JSON.parse(fs.readFileSync(filename(scope.ownerUid),'utf8'));}catch(e){if(e.code==='ENOENT')return initial(scope);throw e;}}
 function write(uid,data){fs.mkdirSync(root,{recursive:true,mode:0o700});const target=filename(uid),tmp=target+'.'+crypto.randomUUID();fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});fs.renameSync(tmp,target);}
 return async(req,res,pathname)=>{
  if(!['/api/pulso/mail-connections','/api/pulso/mail-connections/'].includes(pathname))return false;
  const send=(s,d)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(d));};let held=null;
  try{
   if(req.method!=='POST')bad('método indisponível',405);
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token)bad('entre na sua conta pessoal',401);
   if(!checker){const {getApps,initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='mail-connections')||initializeApp({projectId:'felipedutraapps'},'mail-connections');checker=t=>getAuth(app).verifyIdToken(t);}
   let user;try{user=await checker(token);}catch{bad('sessão não confirmada',401);}const scope=await resolveAccount(user,req.headers['x-pulso-client-profile']||'fe');const pendingKey=scope.profileId+':'+scope.actorUid;
   let n=0,parts=[];for await(const b of req){n+=b.length;if(n>8192)bad('pedido acima do limite',413);parts.push(b);}let input;try{input=JSON.parse(Buffer.concat(parts));}catch{bad('pedido inválido');}
   if(!['list','save','oauth-start','oauth-finish'].includes(input.action))bad('ação indisponível',405);
   if(locks.has(scope.ownerUid))bad('há uma configuração em andamento · tente novamente',429);locks.add(scope.ownerUid);held=scope.ownerUid;
   if(input.action==='list'){
    const data=read(scope),auth=await runner(['auth','list']);
    let receipt={};try{receipt=receiptReader?await receiptReader(scope):scope.profileId==='fe'?JSON.parse(fs.readFileSync('/root/.openclaw/workspace/labs/vinculo-motors-v1/proof/mail-connected.json','utf8')):JSON.parse(fs.readFileSync(path.join(root,scope.profileId+'-mail-verified.json'),'utf8'));}catch{}
    const connected=receipt.authenticated===true&&receipt.mailboxRendered===true&&receipt.account===scope.email;
    const workspace=accountConsent(auth,scope),mail=accountConsent(auth,scope,googleConnectionPlan(scope,'webmail').client);
    const imap=connected||!!mail?.scopes?.includes('https://mail.google.com/');
    const consented=workspace?.services||[];const googleServices=Array.isArray(consented)?consented:typeof consented==='string'?consented.split(','):[];
    send(200,{...data,primaryEmail:scope.email,profileId:scope.profileId,googleConnected:!!workspace,googleServices,gmailReadReady:!!workspace&&(googleServices.includes('gmail')||(workspace.scopes||[]).some(s=>s.includes('gmail')||s==='https://mail.google.com/')),imapConsent:imap,webmailConnected:imap&&connected,webmailVerifiedAt:connected?receipt.checkedAt:null,sendEnabled:false,automationActive:false});
   }else if(input.action==='save'){
    const data=read(scope);if(input.revision!==data.revision)bad('configuração mudou em outra janela · atualize antes de salvar',409);
    const account=validate(input.account);if(scope.profileId!=='fe'&&account.email!==scope.email)bad('a conexão pessoal deve usar o e-mail da titular',403);if(account.email===scope.email&&account.provider!=='google')bad('a caixa pessoal usa Google');
    if(data.accounts.length>=30&&!data.accounts.some(a=>a.email===account.email))bad('limite de caixas atingido');
    const next={revision:data.revision+1,accounts:[...data.accounts.filter(a=>a.email!==account.email),account]};write(scope.ownerUid,next);send(200,next);
   }else if(input.action==='oauth-start'){
    const plan=googleConnectionPlan(scope,input.connection);const prior=pending.get(pendingKey);if(prior&&prior.expires>Date.now()&&prior.plan.kind===plan.kind&&prior.authUrl){send(200,{authUrl:prior.authUrl,account:scope.email,profileId:scope.profileId,services:plan.services,connection:plan.kind,expiresAt:new Date(prior.expires).toISOString()});return true;}const result=await runner([...plan.args,'--step=1']);const url=new URL(result.auth_url),redirect=new URL(url.searchParams.get('redirect_uri'));
    if(url.protocol!=='https:'||url.hostname!=='accounts.google.com'||redirect.protocol!=='http:'||redirect.hostname!=='127.0.0.1'||!url.searchParams.get('state')||(url.searchParams.has('login_hint')&&url.searchParams.get('login_hint').toLowerCase()!==scope.email))throw Error('invalid oauth origin');
    pending.set(pendingKey,{authUrl:url.href,state:url.searchParams.get('state'),redirect:redirect.href,expires:Date.now()+30*60*1000,email:scope.email,ownerUid:scope.ownerUid,plan});
    send(200,{authUrl:url.href,account:scope.email,profileId:scope.profileId,services:plan.services,connection:plan.kind,expiresAt:new Date(Date.now()+30*60*1000).toISOString()});
   }else{
    const p=pending.get(pendingKey);if(!p||p.expires<Date.now()||p.email!==scope.email||p.ownerUid!==scope.ownerUid)bad('a etapa expirou · comece novamente pelo Google');
    let url;try{url=new URL(input.callbackUrl);}catch{bad('cole o endereço de retorno completo no campo protegido');}
    const expected=new URL(p.redirect);
    if(url.origin!==expected.origin||url.pathname!==expected.pathname||url.searchParams.get('state')!==p.state||!url.searchParams.get('code'))bad('retorno não corresponde a esta conexão');
    // Never persist or log the callback. gog validates its state and stores the refresh token.
    // A consumed/uncertain authorization code must never be submitted twice.
    pending.delete(pendingKey);
    const result=await runner([...p.plan.args,'--step=2','--auth-url',url.href]);
    if(result.email&&result.email.toLowerCase()!==scope.email)bad('o Google retornou outra conta · conexão não confirmada',409);
    send(200,{consentSaved:true,account:scope.email,profileId:scope.profileId,connection:p.plan.kind,services:p.plan.services,webmailConnected:false});
   }
  }catch(e){send(e.status||500,{error:e.status?e.message:'não foi possível configurar a conexão'});}finally{if(held)locks.delete(held);}
  return true;
 };
}
module.exports={createMailConnectionsApi,validate};
