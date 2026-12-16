// Authenticated editorial workspace and publication bridge with explicit revision-bound confirmation.
const http=require('node:http'),https=require('node:https'),fs=require('node:fs/promises'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');const {empty,apply,fail}=require('./trama-domain.cjs');
const {readArcaImage,uploadPostizImage,validateImage}=require('./trama-media.cjs');
const {publicationCheck}=require('./trama-publication.cjs');
const {performance:readPerformance}=require('./trama-insights.cjs');
const ROOT='/api/pulso/trama',CREDENTIAL='/root/.openclaw/secrets/trama-postiz.json';
function request(url,{method='GET',body,headers={}}={}){return new Promise((resolve,reject)=>{const u=new URL(url),raw=body===undefined?null:JSON.stringify(body),r=(u.protocol==='https:'?https:http).request(u,{method,headers:{...headers,...(raw?{'content-type':'application/json','content-length':Buffer.byteLength(raw)}:{})}},res=>{let out='';res.on('data',c=>{out+=c;if(out.length>4e6)r.destroy(Error('resposta grande demais'));});res.on('end',()=>{let data;try{data=JSON.parse(out)}catch{return reject(Error('resposta inválida do serviço'))}if(res.statusCode<200||res.statusCode>=300)return reject(Object.assign(Error('serviço respondeu '+res.statusCode),{status:502,upstreamStatus:res.statusCode}));resolve(data);});res.on('error',reject);});r.setTimeout(10000,()=>r.destroy(Error('serviço não respondeu')));r.on('error',reject);if(raw)r.write(raw);r.end();});}
async function postiz(route,opts={}){const c=JSON.parse(await fs.readFile(CREDENTIAL,'utf8'));if(!c.apiKey)fail('Postiz ainda sem credencial operacional',503);return request('http://127.0.0.1:4017/api/public/v1'+route,{...opts,headers:{Authorization:c.apiKey}});}
function verifier(){const {initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='trama-private')||initializeApp({projectId:'felipedutraapps'},'trama-private');return token=>getAuth(app).verifyIdToken(token);}
async function readArca(owner,context,token){const id=encodeURIComponent(JSON.stringify([owner,context]));const u='https://firestore.googleapis.com/v1/projects/felipedutraapps/databases/(default)/documents/workspaces/felipe_dutra/pulso_studio_arca/'+encodeURIComponent(id);let doc;try{doc=await request(u,{headers:{Authorization:'Bearer '+token}})}catch(e){if(e.upstreamStatus===404)return [];throw e;}function val(v){if('stringValue'in v)return v.stringValue;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return v.doubleValue;if(v.arrayValue)return(v.arrayValue.values||[]).map(val);if(v.mapValue)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,val(x)]));return null;}const d=Object.fromEntries(Object.entries(doc.fields||{}).map(([k,v])=>[k,val(v)]));if(d.owner!==owner||d.contextId!==context)fail('acervo fora do contexto',403);return d.files||[];}
async function profileRegistry(){try{return JSON.parse(await fs.readFile(path.resolve(__dirname,'../.preview-private/trama-social-registry.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return {profiles:[]};throw e;}}
async function socialObservation(){try{return JSON.parse(await fs.readFile(path.resolve(__dirname,'../.preview-private/trama-ocre-read.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function createTramaApi({verify,engine=postiz,arca=readArca,media=readArcaImage,upload=uploadPostizImage,registry=profileRegistry,observation=socialObservation,performance=readPerformance,publicImage,stateDir=path.resolve(__dirname,'../.preview-private/trama-v2')}={}){
 let verifyToken=verify;const locks=new Map();
 const read=async file=>{try{return JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e;}};
 const write=async(file,data)=>{const tmp=file+'.'+randomUUID()+'.tmp';await fs.writeFile(tmp,JSON.stringify(data),{mode:0o600});await fs.rename(tmp,file);};
 return async(req,res,pathname)=>{
  if(pathname!==ROOT&&pathname!==ROOT+'/')return false;
  const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
  if(req.method==='GET'){let available=false;try{await request('http://127.0.0.1:4017/api/auth/can-register');available=true}catch{}send(200,{motor:'postiz',available,channels:'requires-authenticated-scope',metrics:'not-collected'});return true;}
  if(req.method!=='POST'){send(405,{error:'método indisponível'});return true;}
  let release,fileLock,lockPath;
  try{
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token)fail('sessão necessária',401);verifyToken||=verifier();let user;try{user=await verifyToken(token)}catch{fail('sessão não confirmada',401)}if(!user?.uid)fail('sessão não confirmada',401);
   let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>300000)fail('pedido acima do limite',413);chunks.push(c);}const input=JSON.parse(Buffer.concat(chunks).toString());
   const {contextId,mode,action}=input;if(typeof contextId!=='string'||!contextId||contextId.length>180||!['demo','work'].includes(mode))fail('contexto inválido');
   // Read-only adapters only. A technical preview identity must not inherit Fe's social accounts.
   const personal=user.email==='felipemachadodutra@gmail.com'&&user.email_verified===true;
   const clientProfile=req.pulsoClientProfile;const dataOwner=req.pulsoAccess?.dataOwnerUid||user.uid;
   const catalog=personal&&mode==='work'&&!clientProfile?await registry():{profiles:[]};const profiles=mode==='demo'?[require('../src/apps/pulso/lib/demoProject.json').profile]:catalog.ownerEmail===user.email?catalog.profiles:[];
   if(action==='performance'){
    if(!personal||mode!=='work')fail('desempenho exige a conta titular',403);
    const profile=profiles.find(p=>p.id===input.profileId);if(!profile)fail('perfil fora deste contexto',403);
    const snapshot=await performance(profile,input.days||28,[user.uid,contextId]);send(200,{snapshot});return true;
   }
   if(action==='social.snapshot'){
    if(clientProfile||!personal||mode!=='work'){send(200,{observations:[],notice:'leituras pessoais indisponíveis nesta sessão'});return true;}
    const value=await observation();const observations=value&&profiles.some(p=>p.handle===value.account)?[value]:[];
    send(200,{observations,notice:observations.length?'leitura registrada · não é monitoramento contínuo':'nenhuma leitura registrada para os perfis deste recorte'});return true;
   }
   if(action==='engine'){
    if(clientProfile){send(200,{authenticated:false,scope:'client-profile',channels:[],notice:'associe os canais deste negócio · contas pessoais não são herdadas'});return true;}
    if(!personal||mode!=='work'){send(200,{authenticated:false,scope:'technical-preview',channels:[],notice:'sessão técnica · canais pessoais não são compartilhados'});return true;}
    const channels=await engine('/integrations');send(200,{authenticated:true,channels:channels.map(c=>({id:c.id,name:c.name,identifier:c.identifier,profile:c.profile,disabled:!!c.disabled})),notice:channels.length?'canais consultados no Postiz':'Postiz autenticado · nenhum canal conectado'});return true;
   }
   if(action==='asset.preview'){
    if(mode!=='work')fail('mídia real não entra na demonstração');
    const assets=await arca(dataOwner,contextId,token),a=assets.find(x=>x.path===input.path&&x.sha256===input.sha256);if(!a)fail('arquivo não consta na ARCA desta conta e contexto',403);
    const bytes=validateImage(await media(dataOwner,contextId,token,a),a);send(200,{dataUrl:'data:'+a.mime+';base64,'+bytes.toString('base64'),sha256:a.sha256});return true;
   }
   if(action==='assets'){send(200,{assets:mode==='demo'?[]:await arca(dataOwner,contextId,token)});return true;}
   const key=createHash('sha256').update(JSON.stringify([dataOwner,contextId,mode])).digest('hex');await fs.mkdir(stateDir,{recursive:true,mode:0o700});const file=path.join(stateDir,key+'.json');
   if(action==='read'){send(200,{board:(await read(file))||empty(mode),ownerId:dataOwner,profiles});return true;}
   if(action==='publication.check'){
    if(mode!=='work'||!personal)fail('publicação exige sua conta pessoal',403);
    const checked=await publicationCheck({board:(await read(file))||empty(mode),id:input.id,profiles,engine,publicImage});
    send(200,{ready:true,itemRevision:checked.i.revision,profile:checked.profile.handle,receiptId:checked.receipt.id,message:'texto, perfil, imagem pública e rascunho conferidos · aguardando confirmação'});return true;
   }
   if(action!=='apply')fail('ação indisponível');
   if(!/^[a-zA-Z0-9_-]{10,100}$/.test(input.requestId||''))fail('pedido sem identidade estável');
   const previous=locks.get(key)||Promise.resolve();let finish;const own=new Promise(r=>finish=r);locks.set(key,own);await previous;release=()=>{finish();if(locks.get(key)===own)locks.delete(key);};
   const lockFile=file+'.lock';try{fileLock=await fs.open(lockFile,'wx',0o600);lockPath=lockFile;}catch(e){if(e.code==='EEXIST')fail('outro escritor está salvando; tente novamente com o mesmo pedido',409);throw e;}
   const b=(await read(file))||empty(mode),digest=createHash('sha256').update(JSON.stringify(input)).digest('hex');
   if(b.requests[input.requestId]){if(b.requests[input.requestId].digest!==digest)fail('identidade de pedido reutilizada com outro conteúdo',409);send(200,{board:b,replayed:true});return true;}
   if(input.baseRevision!==b.revision)fail('outra edição foi salva; seu texto foi preservado. Reabra a versão antes de aplicar.',409);
   if(Object.keys(b.requests).length>=2000)fail('histórico do piloto atingiu o limite; exporte antes de ampliar');
   // Agent proposals cannot approve or schedule: those are distinct human actions.
   if(input.actor==='agent'&&!['item.patch','variant.save','brief.prepare'].includes(input.op))fail('operação fora do mandato de edição da agente',403);
   if(input.op==='asset.link'){
    if(mode==='demo')fail('material real não entra na demonstração');const assets=await arca(dataOwner,contextId,token);const a=assets.find(x=>x.path===input.args?.asset?.path&&x.sha256===input.args.asset.sha256);if(!a)fail('arquivo não consta na ARCA desta conta e contexto',403);input.args.asset=a;
   }
   if(input.op==='distribution.publish'){
    if(mode!=='work'||!personal||input.actor==='agent')fail('publicar exige conta pessoal e confirmação manual',403);
    const {i,receipt:source,remote,channel,profile,text}=await publicationCheck({board:b,id:input.args?.id,profiles,engine,publicImage});
    const confirmation=input.args?.confirmation;
    if(confirmation?.itemRevision!==i.revision||confirmation?.profile!==profile.handle||confirmation?.receiptId!==source.id||confirmation?.publishNow!==true)fail('confirme publicar agora esta revisão neste perfil',403);
    const receipt={...source,id:randomUUID(),kind:'postiz-publish',status:'uncertain',sourceReceiptId:source.id,requestId:input.requestId,at:new Date().toISOString(),submittedAt:new Date().toISOString(),message:'publicação solicitada · aguardando conferência no destino'};
    b.receipts.push(receipt);b.revision++;b.requests[input.requestId]={digest,revision:b.revision,status:'uncertain'};await write(file,b);
    const payload={type:'now',date:receipt.submittedAt,shortLink:false,tags:[],posts:[{integration:{id:channel.id},group:remote.group,value:[{id:remote.id,content:text,image:[{id:source.media.providerId,path:source.media.providerPath}]}],settings:{__type:channel.identifier,post_type:'post'}}]};
    try{const result=await engine('/posts',{method:'POST',body:payload});const ids=(Array.isArray(result)?result:result.posts||[]).map(x=>x.postId||x.id);if(ids.length!==1||ids[0]!==remote.id)throw Error('identidade de publicação não confirmada');receipt.status='processing';receipt.message='recebido pelo publicador · conferir publicação no Instagram';}catch{receipt.message='resultado da publicação incerto · confira o recibo, não reenvie';}
    await write(file,b);send(200,{board:b,ownerId:dataOwner});return true;
   }
   if(input.op==='distribution.reconcile'){
    if(mode!=='work'||!personal||input.actor==='agent')fail('conferência exige conta pessoal e ação manual',403);
    const receipt=b.receipts.find(r=>r.id===input.args?.receiptId&&['postiz-draft','postiz-publish'].includes(r.kind));if(!receipt)fail('recibo não encontrado',404);
    if(!receipt.submittedAt)fail('a submissão não chegou ao Postiz; mídia pendente exige conferência operacional',409);
    const date=+new Date(receipt.submittedAt),query=new URLSearchParams({startDate:new Date(date-86400000).toISOString(),endDate:new Date(date+86400000).toISOString()});
    const result=await engine('/posts?'+query);const found=(result.posts||[]).filter(p=>p.integration?.id===receipt.integrationId&&(receipt.providerIds?.length?receipt.providerIds.includes(p.id):+new Date(p.publishDate)===date&&createHash('sha256').update(p.content||'').digest('hex')===receipt.contentHash));
    receipt.checkedAt=new Date().toISOString();
    if(receipt.kind==='postiz-publish'&&found.length===1&&createHash('sha256').update(found[0].content||'').digest('hex')===receipt.contentHash){const p=found[0];const published=p.state==='PUBLISHED'&&p.releaseId&&/^https:\/\/(www\.)?instagram\.com\//.test(p.releaseURL||'');receipt.status=published?'published':p.state==='ERROR'?'failed':'processing';receipt.releaseURL=published?p.releaseURL:null;receipt.releaseId=published?p.releaseId:null;receipt.message=published?'publicação confirmada no Instagram':p.state==='ERROR'?'publicação falhou no destino · conferir antes de nova tentativa':'publicação ainda sem confirmação no Instagram';}
    else if(receipt.kind==='postiz-draft'&&found.length===1&&found[0].state==='DRAFT'&&!found[0].releaseId&&!found[0].releaseURL&&createHash('sha256').update(found[0].content||'').digest('hex')===receipt.contentHash){receipt.status='draft';receipt.providerIds=[found[0].id];receipt.message='rascunho relido no Postiz · texto e destino conferidos · sem publicação';}
    else {receipt.status='uncertain';receipt.message=found.length?'o estado ou conteúdo mudou no Postiz · conferir antes de prosseguir':'rascunho não localizado nesta consulta · não reenviado';}
    b.revision++;b.requests[input.requestId]={digest,revision:b.revision};await write(file,b);send(200,{board:b,ownerId:dataOwner});return true;
   }
   if(input.op==='distribution.draft'){
    if(mode!=='work'||!personal||input.actor==='agent')fail('rascunho no motor exige conta pessoal, modo de trabalho e ação manual',403);
    const i=b.items.find(x=>x.id===input.args?.id);if(!i)fail('pauta não encontrada',404);
    if(!i.profileId)fail('defina o perfil de destino antes de distribuir');
    if(i.approval?.revision!==i.revision)fail('aprove a revisão antes de preparar distribuição');
    const channels=await engine('/integrations');const c=channels.find(x=>x.id===input.args.integrationId&&!x.disabled);if(!c)fail('canal não pertence à conexão desta conta',403);
    const profile=profiles.find(p=>p.id===i.profileId);const channelHandle=String(c.profile||'').replace(/^https:\/\/(www\.)?instagram\.com\//,'').replace(/^@/,'').replace(/\/$/,'');if(!profile||profile.handle!==channelHandle)fail('o canal conectado não corresponde ao perfil aprovado',403);
    if(b.receipts.some(r=>r.kind==='postiz-draft'&&r.itemId===i.id&&r.itemRevision===i.revision&&r.integrationId===c.id))fail('esta revisão já tem submissão registrada; reconciliar antes de preparar outra',409);
    const supported=['linkedin','linkedin-page','threads','bluesky','mastodon','telegram','instagram','instagram-standalone'];if(!supported.includes(c.identifier))fail('este canal exige mídia ou propriedades específicas; adapter ainda não homologado');
    const variant=input.args.variantId?i.variants.find(v=>v.id===input.args.variantId):null;if(input.args.variantId&&!variant)fail('variação não encontrada');
    const network=value=>String(value||'').trim().toLowerCase().replace(/^instagram-standalone$/,'instagram');
    if(variant&&network(variant.channel)!==network(c.identifier))fail('a variação não corresponde ao canal conectado');
    if(!(variant?variant.text:i.text).trim())fail('a versão escolhida precisa de texto');
    if(i.assets.length>1)fail('este corte aceita uma imagem por rascunho; carrossel ainda não homologado');
    let canonical=null,bytes=null;
    if(i.assets.length){const linked=i.assets[0],assets=await arca(dataOwner,contextId,token);canonical=assets.find(a=>['path','sha256','projectId','revision','mime'].every(k=>a[k]===linked[k]));if(!canonical)fail('a peça revisada não consta mais na ARCA deste contexto',409);bytes=validateImage(await media(dataOwner,contextId,token,canonical),canonical);}
    const payload={type:'draft',date:new Date().toISOString(),shortLink:false,tags:[],posts:[{integration:{id:c.id},value:[{content:variant?variant.text:i.text,image:[]}],settings:{__type:c.identifier,...(c.identifier.startsWith('instagram')?{post_type:'post'}:{})}}]};
    const receipt={id:randomUUID(),requestId:input.requestId,itemId:i.id,itemRevision:i.revision,kind:'postiz-draft',status:'uncertain',at:new Date().toISOString(),message:'submissão iniciada · conferir no motor antes de qualquer repetição',integrationId:c.id,targetProfile:profile.handle,variantId:variant?.id||'',variantChannel:variant?.channel||'',stage:canonical?'upload':'post',contentHash:createHash('sha256').update(variant?variant.text:i.text).digest('hex'),media:canonical?{path:canonical.path,sha256:canonical.sha256,revision:canonical.revision,projectId:canonical.projectId,name:canonical.name}:null};
    b.receipts.push(receipt);b.revision++;b.requests[input.requestId]={digest,revision:b.revision,status:'uncertain'};await write(file,b);
    try{
     if(canonical){const uploaded=await upload(canonical,bytes);if(typeof uploaded?.id!=='string'||typeof uploaded?.path!=='string')throw Error('mídia sem recibo');receipt.media.providerId=uploaded.id;receipt.media.providerPath=uploaded.path;payload.posts[0].value[0].image=[uploaded];await write(file,b);}
     receipt.stage='post';receipt.submittedAt=payload.date;await write(file,b);
     const result=await engine('/posts',{method:'POST',body:payload});const ids=(Array.isArray(result)?result:Array.isArray(result.posts)?result.posts:[]).map(x=>x.postId||x.id).filter(x=>typeof x==='string');if(!ids.length)throw Error('motor respondeu sem identificador de post');receipt.status='draft';receipt.providerIds=ids;receipt.message='rascunho confirmado no Postiz · não agendado nem publicado';b.requests[input.requestId].status='draft';}catch(e){receipt.message=receipt.stage==='upload'?'mídia sem confirmação · nenhum post solicitado · não reenviar':'resultado do motor não confirmado · não reenviar; conferir recibo';}
    await write(file,b);send(200,{board:b,ownerId:dataOwner});return true;
   }
   const requestedProfile=input.op==='create'?input.args?.profileId:input.op==='item.patch'?input.args?.patch?.profileId:null;
   if(requestedProfile&&!profiles.some(p=>p.id===requestedProfile))fail('perfil fora desta conta e contexto',403);
   if(input.op==='performance.brief'){
    if(!personal||mode!=='work')fail('desdobramento exige conta titular',403);
    const profile=profiles.find(p=>p.id===input.args?.profileId);if(!profile)fail('perfil fora deste contexto',403);
    const snapshot=await performance(profile,28,[user.uid,contextId]);const source=snapshot.posts.find(p=>p.id===input.args?.mediaId);if(!source)fail('publicação não consta na leitura deste perfil',404);
    input.args={...input.args,source,handle:profile.handle,observedAt:snapshot.observedAt};
   }
   const updated=apply(b,input,user.uid+(input.actor==='agent'?':agent':':manual'));updated.requests[input.requestId]={digest,revision:updated.revision};
   await write(file,updated);send(200,{board:updated,ownerId:dataOwner});return true;
  }catch(e){send(e.status||400,{error:e.message?.includes('JSON')?'pedido inválido':e.message||'falha na bancada'});return true;}
  finally{try{if(fileLock){await fileLock.close();await fs.unlink(lockPath);}}finally{release?.();}}
 };
}
module.exports={createTramaApi,postiz,request,readArca};
