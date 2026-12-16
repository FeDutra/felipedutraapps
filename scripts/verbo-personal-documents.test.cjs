const {test}=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream');
const {createVerboDocumentsApi,COLLECTION}=require('./verbo-documents-api.cjs');
const ROOT='workspaces/felipe_dutra',PRIVATE=ROOT+'/pulso_client_profiles/nati';
const nati={uid:'uid-nati',email:'natalia.bressan@gmail.com',email_verified:true},fe={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true};
function fixture(){
 const docs=new Map([
  [PRIVATE+'/pulso_sessions/nati_private',{id:'nati_private',profileId:'nati',personalScope:true,personalOwnerUid:nati.uid,ambienteIds:['studio'],originAmbiente:'studio'}],
  [ROOT+'/pulso_sessions/shared_home',{id:'shared_home',profileId:'fe',sharedWithPersonalNati:true,ambienteIds:['home'],originAmbiente:'home'}],
  [ROOT+'/pulso_sessions/fe_private',{id:'fe_private',profileId:'fe',ambienteIds:['business'],originAmbiente:'business'}],
 ]);
 const ref=path=>({path,get:async()=>({exists:docs.has(path),data:()=>structuredClone(docs.get(path))})});
 let tail=Promise.resolve();const db={doc:ref,runTransaction:fn=>{const next=tail.then(async()=>{const writes=[],result=await fn({get:r=>r.get(),set:(r,v)=>writes.push(()=>docs.set(r.path,structuredClone(v)))});writes.forEach(f=>f());return result;});tail=next.catch(()=>{});return next;}};
 return {docs,api:createVerboDocumentsApi({db})};
}
const book=(stamp='stamp-1',text='rascunho Nati')=>({schema:1,stamp,folders:[{id:'folder',name:'pessoal'}],projects:[{id:'document',folderId:'folder',title:'Meu texto',brief:'',revision:0,parts:[{id:'part',title:'abertura',text}],fragments:[],versions:[]}]});
const actor={uid:fe.uid,email:fe.email,subjectId:'fe',businessProfileId:'nati',role:'operator'};
const op=(extra={})=>({action:'saveBook',profileId:'nati',contextId:'nati_private',requestId:'save-1',expectedStamp:'',book:book(),...extra});
test('operator and primary persist/read the same Nati canonical book, never a Fe UID copy',async()=>{
 const {api,docs}=fixture();const receipt=await api.operate(nati.uid,op(),actor,{storageProfileId:'nati'});
 assert.equal(receipt.owner,nati.uid);assert.equal(receipt.actor.subjectId,'fe');assert.equal(receipt.actor.role,'operator');
 assert.equal(docs.has(COLLECTION+'/'+encodeURIComponent(JSON.stringify([fe.uid,'nati_private']))),false);
 const read=await api.operate(nati.uid,{action:'read',profileId:'nati',contextId:'nati_private'},{...nati,subjectId:'nati',role:'primary'},{storageProfileId:'nati'});
 assert.equal(read.book.projects[0].parts[0].text,'rascunho Nati');assert.equal(read.owner,nati.uid);
 assert.deepEqual(await api.operate(nati.uid,op(),actor,{storageProfileId:'nati'}),receipt);
});
test('shared HOME uses the owner book, while private Fe/client contexts stay unavailable',async()=>{
 const {api}=fixture();await api.operate(fe.uid,op({contextId:'shared_home'}),{...nati,subjectId:'nati',role:'primary'},{storageProfileId:'fe'});
 const read=await api.operate(fe.uid,{action:'read',profileId:'fe',contextId:'shared_home'});assert.equal(read.book.projects.length,1);
 await assert.rejects(api.operate(fe.uid,{action:'read',profileId:'nati',contextId:'fe_private'},actor,{storageProfileId:'fe'}),/pessoal não autorizado/);
 await assert.rejects(api.operate(fe.uid,{action:'read',profileId:'nati',contextId:'nati_private'},actor,{storageProfileId:'nati'}),/pessoal não autorizado/);
});
test('two writers cannot overwrite a changed book and repeated uncertain intents remain immutable',async()=>{
 const {api}=fixture();const results=await Promise.allSettled([api.operate(nati.uid,op(),actor,{storageProfileId:'nati'}),api.operate(nati.uid,op({requestId:'save-2',book:book('stamp-2','outro')}),actor,{storageProfileId:'nati'})]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.filter(x=>x.status==='rejected').length,1);
 await assert.rejects(api.operate(nati.uid,op({book:book('stamp-1','conteúdo diferente')}),actor,{storageProfileId:'nati'}),/pedido repetido/);
 await assert.rejects(api.operate(nati.uid,op(),{...actor,uid:nati.uid},{storageProfileId:'nati'}),/outra pessoa/);
});
test('invalid books and revision rollback cannot replace the canonical draft',async()=>{
 const {api}=fixture();await api.operate(nati.uid,op({book:{...book(),projects:[{...book().projects[0],revision:2}]}}),actor,{storageProfileId:'nati'});
 await assert.rejects(api.operate(nati.uid,op({requestId:'save-2',expectedStamp:'stamp-1',book:book('stamp-2')}),actor,{storageProfileId:'nati'}),/revisão/);
 await assert.rejects(api.operate(nati.uid,op({requestId:'save-3',expectedStamp:'stamp-1',book:{...book('stamp-3'),folders:[]}}),actor,{storageProfileId:'nati'}),/inválido/);
});
test('HTTP handle derives titular and effective personal profile from trusted access, ignoring forged body ownership',async()=>{
 const {api,docs}=fixture();const req=Readable.from([JSON.stringify({...op(),owner:fe.uid,storageProfileId:'fe',profileId:'fe'})]);
 Object.assign(req,{method:'POST',headers:{authorization:'Bearer verified'},pulsoVerifiedUser:fe,pulsoClientProfile:{id:'nati',kind:'personal'},pulsoAccess:{uid:fe.uid,subjectId:'fe',role:'operator',dataOwnerUid:nati.uid,storageProfileId:'nati'}});
 const res={writeHead(status){this.status=status;},end(body){this.body=JSON.parse(body);}};
 await api.handle(req,res,'/api/pulso/verbo-documents');assert.equal(res.status,200);assert.equal(res.body.owner,nati.uid);assert.equal(res.body.profileId,'nati');assert.equal(res.body.actor.role,'operator');
 assert.equal(docs.has(COLLECTION+'/'+encodeURIComponent(JSON.stringify([nati.uid,'nati_private']))),true);
});
