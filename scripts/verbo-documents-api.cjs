// Same canonical ARCA document read by the VERBO editor; no parallel document store.
const crypto=require('node:crypto');
const {upsertDocument,cleanId}=require('./verbo-document-domain.cjs');
const {OWNER_EMAIL}=require('./client-profile-domain.cjs');
const {validateBook,validateBookContinuity}=require('./verbo-book-domain.cjs');
const {deriveActorIdentity}=require('./client-access-domain.cjs');
const COLLECTION='workspaces/felipe_dutra/pulso_verbo_arca';
const PROFILE_ROOT='workspaces/felipe_dutra/pulso_client_profiles';
function createVerboDocumentsApi(deps={}){
 let services;
 function service(){if(services)return services;const{initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='verbo-documents')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'verbo-documents');return services={db:getFirestore(app),verify:t=>getAuth(app).verifyIdToken(t)};}
 const db=()=>deps.db||service().db;
 async function operate(owner,input,actorIdentity=null,scope={}){
  cleanId(owner,'titular');cleanId(input.contextId,'contexto');
  const profileId=input.profileId||'fe',personal=profileId==='nati',storageProfileId=scope.storageProfileId||profileId;
  if(personal&&!['nati','fe'].includes(storageProfileId))throw Object.assign(Error('titularidade pessoal inválida'),{status:403});
  const root=personal&&storageProfileId==='nati'?PROFILE_ROOT+'/nati':'workspaces/felipe_dutra';
  const contextRef=db().doc(root+'/pulso_sessions/'+input.contextId);
  function validateContext(record){
   if(!record||record.archived||(record.profileId||'fe')!==storageProfileId)throw Object.assign(Error('contexto não pertence a este perfil'),{status:403});
   if(personal&&(storageProfileId==='nati'?(record.personalScope!==true||record.personalOwnerUid!==owner):!(record.sharedWithPersonalNati===true&&Array.isArray(record.ambienteIds)&&record.ambienteIds.length&&record.ambienteIds.every(x=>['home','out'].includes(x))&&['home','out'].includes(record.originAmbiente))))throw Object.assign(Error('contexto pessoal não autorizado'),{status:403});
  }
  const context=await contextRef.get();validateContext(context.exists?context.data():null);
  const target=db().doc(COLLECTION+'/'+encodeURIComponent(JSON.stringify([owner,input.contextId])));
  const empty={schema:1,stamp:'',folders:[],projects:[]};
  if(input.action==='read'){const snap=await target.get();const book=snap.exists?JSON.parse(snap.data().book):empty;return {book,contextId:input.contextId,owner};}
  if(!['saveDocument','saveBook'].includes(input.action))throw Error('ação inválida');
  if(input.action==='saveBook'&&!personal)throw Object.assign(Error('salvamento integral disponível somente no acervo pessoal autorizado'),{status:403});
  cleanId(input.requestId,'pedido');
  const request=db().doc(target.path+'/agentRequests/'+input.requestId),hash=crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return db().runTransaction(async tx=>{const currentContext=await tx.get(contextRef);validateContext(currentContext.exists?currentContext.data():null);const previous=await tx.get(request);if(previous.exists){if(previous.data().hash!==hash)throw Error('pedido repetido com conteúdo diferente');if(actorIdentity&&previous.data().actorUid&&previous.data().actorUid!==actorIdentity.uid)throw Object.assign(Error('pedido pertence a outra pessoa'),{status:403});return previous.data().receipt;}
   const snap=await tx.get(target),book=snap.exists?JSON.parse(snap.data().book):empty;
   if(input.expectedStamp!==book.stamp)throw Error('acervo mudou · recarregue antes de salvar');
   if(input.action==='saveBook'){
    const payload=validateBook(input.book);validateBookContinuity(book,input.book);
    if(input.book.stamp===book.stamp&&payload!==JSON.stringify(book))throw Object.assign(Error('alteração exige nova revisão do acervo'),{status:409});
    const receipt={owner,profileId,storageProfileId,contextId:input.contextId,stamp:input.book.stamp,requestId:input.requestId,status:'saved',...(actorIdentity?{actor:actorIdentity}:{})};
    tx.set(target,{schema:1,owner,context:input.contextId,profileId:storageProfileId,book:payload,stamp:input.book.stamp,updatedAt:Date.now(),...(actorIdentity?{updatedBy:actorIdentity}:{})});
    tx.set(request,{hash,receipt,...(actorIdentity?{actorUid:actorIdentity.uid}:{})});return receipt;
   }
   const next=upsertDocument(book,input);if(actorIdentity)next.document.provenance.actor=actorIdentity;const payload=JSON.stringify(next.book);
   if(Buffer.byteLength(payload)>850000)throw Error('acervo excede limite · original preservado');
   const receipt={owner,profileId:input.profileId||'fe',contextId:input.contextId,documentId:next.document.id,folderId:next.document.folderId,revision:next.document.revision,stamp:next.book.stamp,status:'draft',requestId:input.requestId,...(actorIdentity?{actor:actorIdentity}:{})};
   tx.set(target,{schema:1,owner,context:input.contextId,book:payload,stamp:next.book.stamp,updatedAt:Date.now()});tx.set(request,{hash,receipt,...(actorIdentity?{actorUid:actorIdentity.uid}:{})});return receipt;
  });
 }
 async function readBook(owner,contextId){
  cleanId(owner,'titular');cleanId(contextId,'contexto');const target=db().doc(COLLECTION+'/'+encodeURIComponent(JSON.stringify([owner,contextId]))),snap=await target.get();return snap.exists?JSON.parse(snap.data().book):{schema:1,stamp:'',folders:[],projects:[]};
 }
 async function shareDocument(owner,input){
  cleanId(input.profileId,'perfil');cleanId(input.contextId,'contexto compartilhado');cleanId(input.sourceContextId,'contexto de origem');cleanId(input.documentId,'documento');
  const source=await readBook(owner,input.sourceContextId),document=source.projects.find(project=>project.id===input.documentId);if(!document)throw Object.assign(Error('documento não encontrado no acervo canônico'),{status:404});if(document.revision!==input.revision)throw Object.assign(Error('a revisão do documento mudou · releia antes de compartilhar'),{status:409});
  const folder=source.folders.find(item=>item.id===document.folderId),id=crypto.createHash('sha256').update(JSON.stringify([input.profileId,input.sourceContextId,input.documentId])).digest('hex'),ref=db().doc(`${PROFILE_ROOT}/${input.profileId}/shared_verbo/${id}`),old=await ref.get(),revision=(old.exists?old.data().revision:0)+1;
  await ref.set({schema:1,id,profileId:input.profileId,teamContextId:input.contextId,sourceContextId:input.sourceContextId,documentId:document.id,documentRevision:document.revision,folderId:document.folderId,folderName:folder?.name||'',title:document.title,status:'active',revision,updatedAt:new Date(),createdAt:old.exists?old.data().createdAt:new Date()});
  return {id,profileId:input.profileId,teamContextId:input.contextId,sourceContextId:input.sourceContextId,documentId:document.id,documentRevision:document.revision,status:'active',revision};
 }
 async function readShared(owner,profileId,teamContextId){
  cleanId(profileId,'perfil');cleanId(teamContextId,'contexto compartilhado');const snapshot=await db().collection(`${PROFILE_ROOT}/${profileId}/shared_verbo`).get(),items=[];
  for(const row of snapshot.docs.map(doc=>doc.data()).filter(row=>row.status==='active'&&row.teamContextId===teamContextId)){
   const book=await readBook(owner,row.sourceContextId),document=book.projects.find(project=>project.id===row.documentId),folder=book.folders.find(item=>item.id===document?.folderId);
   if(!document||document.revision!==row.documentRevision){items.push({id:row.id,documentId:row.documentId,status:'stale',sharedRevision:row.documentRevision});continue;}
   items.push({id:row.id,documentId:document.id,folderId:document.folderId,folderName:folder?.name||row.folderName||'',title:document.title,brief:document.brief,parts:document.parts,revision:document.revision,status:'shared-read-only'});
  }
  return {schema:1,profileId,contextId:teamContextId,items};
 }
 async function handle(req,res,pathname){if(pathname.replace(/\/$/,'')!=='/api/pulso/verbo-documents')return false;const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
  try{if(req.method!=='POST')throw Object.assign(Error('método inválido'),{status:405});const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)throw Object.assign(Error('sessão necessária'),{status:401});const user=req.pulsoVerifiedUser||await(deps.verify||service().verify)(token);if(!user.email_verified||!user.uid)throw Object.assign(Error('sessão verificada necessária'),{status:403});const profileId=req.pulsoClientProfile?.id||'fe',access=req.pulsoAccess;if(user.email!==OWNER_EMAIL&&!access)throw Object.assign(Error('membership necessária'),{status:403});let raw='';for await(const b of req){raw+=b;if(Buffer.byteLength(raw)>1000000)throw Object.assign(Error('documento acima do limite'),{status:413});}const input=JSON.parse(raw||'{}');
   const dataOwnerUid=access?.dataOwnerUid||user.uid;
   if(profileId==='nati'&&(!access||access.uid!==user.uid||!['primary','operator'].includes(access.role)))throw Object.assign(Error('acesso pessoal não confirmado'),{status:403});
   const actorIdentity=profileId==='nati'?{uid:user.uid,email:user.email,subjectId:access.subjectId,businessProfileId:profileId,role:access.role}:user.email===OWNER_EMAIL?{uid:user.uid,email:user.email,subjectId:'fe',businessProfileId:profileId,role:'owner'}:deriveActorIdentity(user,access,profileId);
   if(profileId==='nati'&&['readShared','shareDocument'].includes(input.action))throw Object.assign(Error('use o acervo canônico autorizado deste contexto pessoal'),{status:403});
   if(input.action==='readShared'){send(200,await readShared(dataOwnerUid,profileId,input.contextId));return true;}
   if(input.action==='shareDocument'){
    if(user.email!==OWNER_EMAIL)throw Object.assign(Error('somente a conta titular compartilha documentos'),{status:403});send(200,await shareDocument(dataOwnerUid,{...input,profileId}));return true;
   }
   send(200,await operate(dataOwnerUid,{...input,profileId,...(access?.role!=='owner'&&user.email!==OWNER_EMAIL?{source:'member-editor'}:{})},actorIdentity,{storageProfileId:access?.storageProfileId||profileId}));
  }catch(e){send(e.status||409,{error:/token|credential|Firebase/i.test(e.message)?'sessão não confirmada':e.message});}return true;
 }
 return {handle,operate,shareDocument,readShared};
}
module.exports={createVerboDocumentsApi,COLLECTION,PROFILE_ROOT};
