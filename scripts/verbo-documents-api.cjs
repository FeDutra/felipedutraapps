// Same canonical ARCA document read by the VERBO editor; no parallel document store.
const crypto=require('node:crypto');
const {upsertDocument,cleanId}=require('./verbo-document-domain.cjs');
const {OWNER_EMAIL}=require('./client-profile-domain.cjs');
const COLLECTION='workspaces/felipe_dutra/pulso_verbo_arca';
function createVerboDocumentsApi(deps={}){
 let services;
 function service(){if(services)return services;const{initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='verbo-documents')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'verbo-documents');return services={db:getFirestore(app),verify:t=>getAuth(app).verifyIdToken(t)};}
 const db=()=>deps.db||service().db;
 async function operate(owner,input){
  cleanId(owner,'titular');cleanId(input.contextId,'contexto');
  const context=await db().doc('workspaces/felipe_dutra/pulso_sessions/'+input.contextId).get();if(!context.exists||context.data().archived||(context.data().profileId||'fe')!==(input.profileId||'fe'))throw Object.assign(Error('contexto não pertence a este perfil'),{status:403});
  const target=db().doc(COLLECTION+'/'+encodeURIComponent(JSON.stringify([owner,input.contextId])));
  const empty={schema:1,stamp:'',folders:[],projects:[]};
  if(input.action==='read'){const snap=await target.get();const book=snap.exists?JSON.parse(snap.data().book):empty;return {book,contextId:input.contextId,owner};}
  if(input.action!=='saveDocument')throw Error('ação inválida');
  cleanId(input.requestId,'pedido');
  const request=db().doc(target.path+'/agentRequests/'+input.requestId),hash=crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return db().runTransaction(async tx=>{const previous=await tx.get(request);if(previous.exists){if(previous.data().hash!==hash)throw Error('pedido repetido com conteúdo diferente');return previous.data().receipt;}
   const snap=await tx.get(target),book=snap.exists?JSON.parse(snap.data().book):empty;
   if(input.expectedStamp!==book.stamp)throw Error('acervo mudou · recarregue antes de salvar');
   const next=upsertDocument(book,input),payload=JSON.stringify(next.book);
   if(Buffer.byteLength(payload)>850000)throw Error('acervo excede limite · original preservado');
   const receipt={owner,profileId:input.profileId||'fe',contextId:input.contextId,documentId:next.document.id,folderId:next.document.folderId,revision:next.document.revision,stamp:next.book.stamp,status:'draft',requestId:input.requestId};
   tx.set(target,{schema:1,owner,context:input.contextId,book:payload,stamp:next.book.stamp,updatedAt:Date.now()});tx.set(request,{hash,receipt});return receipt;
  });
 }
 async function handle(req,res,pathname){if(pathname.replace(/\/$/,'')!=='/api/pulso/verbo-documents')return false;const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
  try{if(req.method!=='POST')throw Object.assign(Error('método inválido'),{status:405});const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)throw Object.assign(Error('sessão necessária'),{status:401});const user=await(deps.verify||service().verify)(token);if(user.email!==OWNER_EMAIL||!user.email_verified||!user.uid)throw Object.assign(Error('conta titular necessária'),{status:403});let raw='';for await(const b of req){raw+=b;if(Buffer.byteLength(raw)>256000)throw Error('documento acima do limite');}const input=JSON.parse(raw||'{}');
   send(200,await operate(user.uid,{...input,profileId:req.pulsoClientProfile?.id||'fe'}));
  }catch(e){send(e.status||409,{error:/token|credential|Firebase/i.test(e.message)?'sessão não confirmada':e.message});}return true;
 }
 return {handle,operate};
}
module.exports={createVerboDocumentsApi,COLLECTION};
