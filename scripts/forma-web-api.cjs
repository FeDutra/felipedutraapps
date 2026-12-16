// Authenticated PULSO facade over the official loopback Open Design API.
const {api}=require('./opendesign-execute.cjs');
const {projectVersion}=require('./opendesign-binding.cjs');
const {createHash,randomUUID}=require('node:crypto');
const fs=require('node:fs/promises'),path=require('node:path');
const {sourceProject}=require('./studio-library-api.cjs');
const ROOT='/api/miniapps/forma-web';
const types=['site','landing page','apresentação','front de app','tela'];
const fileOK=n=>typeof n==='string'&&/^(?:[a-zA-Z0-9_-]{1,80}\/)*[a-zA-Z0-9_-]{1,80}\.(html|css)$/.test(n);
function firebaseVerifier(){const {initializeApp,getApps}=require('firebase-admin/app');const {getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='forma-private')||initializeApp({projectId:'felipedutraapps'},'forma-private');return async token=>(await getAuth(app).verifyIdToken(token)).uid;}
function createFormaWebApi({read=api,verify,stateDir=path.resolve(__dirname,'../.preview-private/web')}={}){
 let verifyToken=verify;
 return async(req,res,pathname)=>{
  if(pathname!==ROOT)return false;
  const send=(s,d)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(d));};
  let release;try{
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token){send(401,{error:'sessão necessária'});return true;}
   verifyToken||=firebaseVerifier();const verifiedOwner=await verifyToken(token);const owner=req.pulsoAccess?.dataOwnerUid||verifiedOwner;if(!owner)throw Error('conta não confirmada');
   let bytes=0,chunks=[];for await(const c of req){bytes+=c.length;if(bytes>12000000)throw Error('arquivo acima de 12 MB');chunks.push(c);}const input=chunks.length?JSON.parse(Buffer.concat(chunks)):{};
   const context=input.contextId;if(typeof context!=='string'||!context||context.length>180)throw Error('contexto inválido');
   const scope=createHash('sha256').update(owner+'\0'+context).digest('hex').slice(0,24);
   const list=()=>read('/api/projects').then(r=>JSON.parse(r).projects.filter(p=>p.id.startsWith('pulso-web-'+scope+'-')&&p.metadata?.pulso?.owner===owner&&p.metadata?.pulso?.contextId===context));
   if(input.action==='list'){send(200,{projects:(await list()).map(p=>({id:p.id,name:p.name,type:p.metadata.pulso.type}))});return true;}
   if(input.action==='create'){
    if(!types.includes(input.type)||typeof input.name!=='string'||!input.name.trim()||input.name.length>120||! /^[a-f0-9-]{36}$/.test(input.id||''))throw Error('novo projeto inválido');
    const id='pulso-web-'+scope+'-'+input.id.slice(0,8),old=(await list()).find(p=>p.id===id);
    if(!old)await read('/api/projects',{id,name:input.name.trim(),skipDiscoveryBrief:true,metadata:{kind:'prototype',entryFile:'index.html',pulso:{owner,contextId:context,type:input.type}}});
    const root='/api/projects/'+id+'/files';const inventory=JSON.parse(await read(root)).files;
    if(!inventory.some(f=>f.name==='index.html'))await read(root,{name:'index.html',content:'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>novo trabalho</title><body><main></main></body></html>',source:'manual',versionLabel:'PULSO · mesa inicial'});
    send(200,{id});return true;
   }
   const imported=sourceProject(owner,context,input.projectId);
   const project=imported?{id:imported.engineProjectId,name:imported.title,metadata:{pulso:{type:imported.mode==='static'?'peça estática':'site'}}}:(await list()).find(p=>p.id===input.projectId);if(!project){send(404,{error:'projeto fora desta conta e contexto'});return true;}
   const root='/api/projects/'+project.id+'/files';
   const inventory=()=>read(root).then(r=>JSON.parse(r).files);
   if(input.action==='open'){
    const files=await inventory(),version=projectVersion(files),names=files.map(f=>f.name).filter(fileOK),content={};let total=0;
    for(const name of names){content[name]=await read(root+'/'+name);total+=Buffer.byteLength(content[name]);if(total>24000000)throw Error('projeto acima do limite da bancada');}
    if(projectVersion(await inventory())!==version)throw Error('a versão mudou durante a leitura');
    send(200,{id:project.id,name:project.name,type:project.metadata.pulso.type,version,files:content,...(imported?{previewBase:'/api/miniapps/studio-library/files/'+encodeURIComponent(imported.id)+'/'}:{})});return true;
   }
   if(input.action==='history'){
    if(!fileOK(input.file))throw Error('arquivo inválido');send(200,JSON.parse(await read(root+'/'+input.file+'/versions?bootstrap=0')));return true;
   }
   if(input.action==='save'){
    if(!fileOK(input.file)||typeof input.content!=='string'||Buffer.byteLength(input.content)>10000000||! /^[a-f0-9]{64}$/.test(input.baseVersion||''))throw Error('alteração inválida');
    await fs.mkdir(stateDir,{recursive:true,mode:0o700});const lockPath=path.join(stateDir,project.id+'.lock');const lock=await fs.open(lockPath,'wx',0o600).catch(()=>{throw Error('outro escritor está usando este projeto');});release=async()=>{await lock.close();await fs.unlink(lockPath);};
    const before=await inventory();if(projectVersion(before)!==input.baseVersion){send(409,{error:'a versão mudou · rascunho preservado'});return true;}
    const backup=before.some(f=>f.name===input.file)?await read(root+'/'+input.file):null;
    const receipt=path.join(stateDir,project.id+'-'+randomUUID()+'.json');await fs.writeFile(receipt,JSON.stringify({projectId:project.id,file:input.file,baseVersion:input.baseVersion,backup,status:'prepared'}),{mode:0o600});
    if(projectVersion(await inventory())!==input.baseVersion)throw Error('a versão mudou antes de salvar');
    const result=JSON.parse(await read(root,{name:input.file,content:input.content,source:'manual',versionLabel:'PULSO · revisão WEB'}));
    if(result.versionWarning||!result.version?.id)throw Error('versão não confirmada pelo Open Design');
    if(await read(root+'/'+input.file)!==input.content)throw Error('gravação não confirmada');
    const version=projectVersion(await inventory());await fs.writeFile(receipt,JSON.stringify({projectId:project.id,file:input.file,baseVersion:input.baseVersion,backup,status:'completed',version,versionId:result.version.id}),{mode:0o600});send(200,{version,versionId:result.version.id});return true;
   }
   throw Error('operação indisponível');
  }catch(e){send(400,{error:/Firebase|token|credential/i.test(e.message)?'sessão não confirmada':e.message});return true;}finally{await release?.();}
 };
}
module.exports={createFormaWebApi,ROOT,fileOK};
