// Personal Gmail read adapter. No send/modify/draft methods or caller-selected account.
const {execFile}=require('node:child_process');
const {OWNER_EMAIL:ACCOUNT,createPersonalConnectionsResolver}=require('./personal-connections-domain.cjs');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
function gog(args,scope={email:ACCOUNT,client:'default'}){return new Promise((resolve,reject)=>execFile('/usr/local/bin/gog',['--account',scope.email,'--client',scope.client,'--json','--no-input',...args],{timeout:25000,maxBuffer:4*1024*1024},(error,stdout)=>{if(error)return reject(Object.assign(Error('Gmail não respondeu · tente atualizar'),{status:502}));try{resolve(JSON.parse(stdout));}catch{reject(Object.assign(Error('resposta inválida do Gmail'),{status:502}));}}));}
function verifier(){const {getApps,initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='vinculo-mail')||initializeApp({projectId:'felipedutraapps'},'vinculo-mail');return token=>getAuth(app).verifyIdToken(token);}
function createVinculoMailApi({verify,resolveAccount=createPersonalConnectionsResolver(),reader=gog}={}){
 let check=verify,active=0;
 return async(req,res,pathname)=>{
  if(!['/api/pulso/vinculo/mail','/api/pulso/vinculo/mail/'].includes(pathname))return false;
  const send=(status,value)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(value));};
  let occupied=false;
  try{
   if(req.method!=='POST')fail('método indisponível',405);
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token)fail('entre na sua conta pessoal',401);
   check||=verifier();let user;try{user=await check(token);}catch{fail('sessão não confirmada',401);}
   const scope=await resolveAccount(user,req.headers['x-pulso-client-profile']||'fe');
   const read=args=>reader(args,scope);
   let size=0,parts=[];for await(const p of req){size+=p.length;if(size>4096)fail('pedido acima do limite',413);parts.push(p);}
   let input;try{input=JSON.parse(Buffer.concat(parts));}catch{fail('pedido inválido');}
   if(input.account!==undefined||input.mode==='demo')fail('conta ou demonstração fora deste acesso',403);
   if(!['list','get','labels'].includes(input.action))fail('ação indisponível',405);
   if(active>=2)fail('caixa ocupada · tente novamente',429);active++;occupied=true;
   if(input.action==='labels'){const r=await read(['gmail','labels','list']);send(200,{account:scope.email,labels:(r.labels||[]).map(l=>({id:l.id,name:l.name,type:l.type}))});
   }else if(input.action==='list'){
    const query=input.query??'',page=input.page??'',folder=input.folder||'INBOX';
    const folders={INBOX:'in:inbox',SENT:'in:sent',DRAFT:'in:drafts',STARRED:'is:starred',SPAM:'in:spam',TRASH:'in:trash',ALL:'in:anywhere'};let folderScope=Object.hasOwn(folders,folder)?folders[folder]:null;
    if(!folderScope){if(typeof folder!=='string'||folder.length>160)fail('pasta inválida');const labels=await read(['gmail','labels','list']);const label=(labels.labels||[]).find(l=>l.id===folder);if(!label)fail('etiqueta indisponível');folderScope='label:"'+label.name.replaceAll('\\','\\\\').replaceAll('"','\\"')+'"';}
    if(typeof query!=='string'||query.length>300||typeof page!=='string'||page.length>2048)fail('busca inválida');
    const result=await read(['gmail','messages','search',folderScope+' '+query,'--max','20','--timezone','America/Sao_Paulo',...(page?['--page',page]:[])]);
    send(200,{account:scope.email,source:'Gmail API',observedAt:new Date().toISOString(),messages:(result.messages||[]).map(m=>({id:m.id,threadId:m.threadId,from:m.from||'',subject:m.subject||'(sem assunto)',date:m.date||'',labels:m.labels||[],unread:(m.labels||[]).includes('UNREAD')})),nextPageToken:result.nextPageToken||null});
   }else{
    if(typeof input.id!=='string'||! /^[a-f0-9]{8,32}$/.test(input.id))fail('mensagem inválida');
    const r=await read(['gmail','get',input.id,'--format','full']);
    if(r.message?.id!==input.id)fail('identidade da mensagem não confirmada',502);
    // Only textual content is returned. React escapes markup; no remote content is loaded.
    send(200,{account:scope.email,message:{id:input.id,from:r.headers?.from||'',to:r.headers?.to||'',subject:r.headers?.subject||'(sem assunto)',date:new Date(Number(r.message.internalDate)).toISOString(),body:String(r.body||r.message.snippet||'Sem conteúdo textual.').slice(0,200000),truncated:String(r.body||'').length>200000,labels:r.message.labelIds||[],attachments:(r.attachments||[]).map(a=>({name:a.filename||a.name||'anexo',size:a.size||0,mimeType:a.mimeType||''})),unread:(r.message.labelIds||[]).includes('UNREAD')}});
   }
  }catch(e){send(e.status||500,{error:e.status?e.message:'não foi possível consultar a caixa'});}finally{if(occupied)active--;}
  return true;
 };
}
module.exports={createVinculoMailApi,ACCOUNT,gog};
