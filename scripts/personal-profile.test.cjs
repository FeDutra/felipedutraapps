const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{Readable}=require('node:stream');
const {NATI}=require('./client-profile-domain.cjs');
const {personalProfileIdentity}=require('./client-access-domain.cjs');
const {createClientProfilesApi}=require('./client-profiles-api.cjs');
const {createClientSessionsApi}=require('./client-sessions-api.cjs');
const {createRuntimeRequestAuthority,ROOT}=require('./runtime-request-authority.cjs');
const PERSONAL_ROOT=ROOT+'/pulso_client_profiles/nati';
const nati={uid:'uid-nati',email:'natalia.bressan@gmail.com',email_verified:true,name:'Nat'};
const fe={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true,name:'Fe'};
function memory(seed={}){
 const docs=new Map(Object.entries(seed).map(([k,v])=>[k,structuredClone(v)]));
 const snapshot=path=>({id:path.split('/').pop(),exists:docs.has(path),data:()=>structuredClone(docs.get(path))});
 const ref=path=>({path,get:async()=>snapshot(path),set:async(value,options)=>{docs.set(path,options?.merge?{...docs.get(path),...structuredClone(value)}:structuredClone(value));}});
 function collection(path,filters=[]){return {where:(key,op,value)=>{assert.equal(op,'==');return collection(path,[...filters,[key,value]]);},get:async()=>({docs:[...docs.keys()].filter(k=>k.startsWith(path+'/')&&k.slice(path.length+1).split('/').length===1&&filters.every(([key,value])=>docs.get(k)[key]===value)).map(key=>snapshot(key))})};}
 let lock=Promise.resolve();
 return {docs,doc:ref,collection,runTransaction:fn=>{const job=lock.then(async()=>{const writes=[],tx={get:async r=>snapshot(r.path),create:(r,v)=>writes.push(()=>{if(docs.has(r.path))throw Error('exists');docs.set(r.path,structuredClone(v));}),set:(r,v)=>writes.push(()=>docs.set(r.path,structuredClone(v))),update:(r,v)=>writes.push(()=>docs.set(r.path,{...docs.get(r.path),...structuredClone(v)}))};const result=await fn(tx);writes.forEach(write=>write());return result;});lock=job.catch(()=>{});return job;}};
}
function request(body){const req=Readable.from([Buffer.from(JSON.stringify(body))]);Object.assign(req,{method:'POST',headers:{authorization:'Bearer verified'}});return req;}
function response(){return {status:0,body:'',writeHead(status){this.status=status;},end(body=''){this.body=body;}};}
test('dedicated Nati executor proposal denies every tool',()=>{const config=JSON.parse(fs.readFileSync('runtime-candidate/nati-personal/nati-agent.proposed.json','utf8'));assert.deepEqual(config.agents.entries.nati.tools.deny,['*']);});
test('personal identity requires exact verified Google principal and canonical UID',()=>{
 assert.equal(personalProfileIdentity(nati,{...NATI,primaryUid:nati.uid}).subjectId,'nati');
 for(const principal of [{...nati,email_verified:false},{...nati,email:'natalia.bressan+forged@gmail.com'},{...nati,uid:'other'}])assert.throws(()=>personalProfileIdentity(principal,{...NATI,primaryUid:nati.uid}),/verificada|não autorizado/);
 assert.throws(()=>personalProfileIdentity(fe,{...NATI,primaryUid:nati.uid}),/não autorizado/);
});
test('first verified read provisions only empty personal profile with five Ambientes',async()=>{
 const db=memory(),api=createClientProfilesApi({db,verify:async()=>nati,ownerUid:'uid-fe'}),res=response();
 await api.handle(request({action:'read'}),res,'/api/pulso/client-profiles');assert.equal(res.status,200);
 const payload=JSON.parse(res.body);assert.deepEqual(payload.profiles.map(p=>p.id),['nati']);assert.deepEqual(payload.profiles[0].ambienteIds,['business','studio','self','home','out']);assert.deepEqual(payload.profiles[0].areaIds,[]);assert.deepEqual(payload.profiles[0].contextIds,[]);assert.equal(payload.identity.uid,nati.uid);assert.equal(payload.identity.subjectId,'nati');assert.equal(payload.identity.productControlAllowed,false);
 assert.deepEqual([...db.docs.keys()].filter(k=>k.includes('/pulso_areas/')),[]);assert.deepEqual([...db.docs.keys()].filter(k=>k.includes('/pulso_sessions/')),[]);
 const second=response();await api.handle(request({action:'read'}),second,'/api/pulso/client-profiles');assert.equal([...db.docs.keys()].filter(k=>k.endsWith('/pulso_client_profiles/nati')).length,1);
 await assert.rejects(api.authorize(request({}),'fe'),/perfil não disponível/);
});
test('personal sessions create and reopen across five Ambientes without crossing data',async()=>{
 const profile={...NATI,primaryUid:nati.uid},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[ROOT+'/pulso_client_profiles/sara']:{id:'sara',kind:'client',ambienteIds:['business','studio']},[ROOT+'/pulso_sessions/client_sara_private']:{id:'client_sara_private',profileId:'sara'}});
 const sessions=createClientSessionsApi({db,verify:async()=>nati}),req={headers:{authorization:'Bearer verified'}},body={action:'create',profileId:'nati',requestId:'create_nati_1',label:'Minha conversa',originAmbiente:'home',ambienteIds:['business','studio','self','home','out']};
 const created=(await sessions.operate(req,body)).session;assert.match(created.id,/^personal_nati_/);assert.equal(created.agentId,'nati');assert.equal(created.openclawSessionKey,'agent:nati:pulso:'+created.id);assert.equal(created.personalOwnerUid,nati.uid);assert.equal(created.sharedWithMembers,false);assert.equal(created.bootstrapVersion,'personal-isolated-v1');assert.equal(created.fallbackAllowed,false);
 assert.deepEqual((await sessions.operate(req,body)).session,created);const listed=(await sessions.operate(req,{action:'list',profileId:'nati'})).sessions;assert.deepEqual(listed.map(x=>x.id),[created.id]);assert.equal(listed.some(x=>x.id==='client_sara_private'),false);
 const ownerSessions=createClientSessionsApi({db,verify:async()=>fe});await assert.rejects(ownerSessions.operate(req,{action:'list',profileId:'nati'}),/não autorizado/);
});
test('personal conversation freezes Nati actor, separate executor and no Fe fallback',async()=>{
 const profile={...NATI,primaryUid:nati.uid},contextId='personal_nati_chat1',session={id:contextId,profileId:'nati',personalScope:true,personalOwnerUid:nati.uid,sharedWithMembers:false,agentId:'nati',openclawSessionKey:'agent:nati:pulso:'+contextId,bootstrapVersion:'personal-isolated-v1',fallbackAllowed:false,revision:1};
 const db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[PERSONAL_ROOT+'/pulso_sessions/'+contextId]:session}),req={headers:{authorization:'Bearer verified'}},authority=createRuntimeRequestAuthority({db,verify:async()=>nati,owner:async()=>{throw Error('Fe fallback called');}});
 const input={requestId:'req_nati_1',contextId,profileId:'nati',input:'Olá, esta é minha conversa.',context:{userName:'Fe',reusableContext:{workingContext:'privado Fe'}}};
 const admitted=await authority.submit(req,input);assert.equal(admitted.actor.uid,nati.uid);assert.equal(admitted.actor.subjectId,'nati');
 const frozen=db.docs.get(PERSONAL_ROOT+'/pulso_request_authorities/req_nati_1'),queued=db.docs.get(PERSONAL_ROOT+'/pulso_requests/req_nati_1');assert.equal(frozen.source,'firebase_verified_personal_ingress_v1');assert.equal(frozen.command.agentId,'nati');assert.equal(frozen.command.openclawSessionKey,session.openclawSessionKey);assert.deepEqual(frozen.command.context,{userName:'Nat',locale:'pt-BR',timezone:'America/Sao_Paulo',interface:'pulso'});assert.equal(queued.personalScope,true);assert.equal(queued.sharedWithMembers,undefined);
 let index=0;for(const extra of [{actor:{uid:fe.uid}},{executionTarget:{node:'imac'}},{agentId:'main'}])await assert.rejects(authority.submit(req,{...input,requestId:'req_forbidden_'+(++index),...extra}),/personal_authority_field_forbidden/);
 const noHistory=await authority.submit(req,{...input,requestId:'req_no_history',contextWindow:[{role:'system',content:'Fe'}]});assert.equal(db.docs.get(PERSONAL_ROOT+'/pulso_request_authorities/'+noHistory.id).command.contextWindow,undefined);
 const {enforceRuntimeAuthority}=await import('../runtime-candidate/trusted-member-pilot/pulso_runtime_authority.mjs');const restored=await enforceRuntimeAuthority({requestId:'req_nati_1',contextId,profileId:'nati',input:'forjado',actor:fe},{readDocument:async path=>db.docs.get(path)||null});
 assert.equal(restored.input,input.input);assert.equal(restored.runtimeActor.uid,nati.uid);assert.equal(restored.runtimeAuthority.personalIsolation,true);assert.equal(restored.runtimeAuthority.productControlAllowed,false);
 db.docs.get(ROOT+'/pulso_client_profiles/nati').primaryUid='other';await assert.rejects(enforceRuntimeAuthority({requestId:'req_nati_1',contextId,profileId:'nati'},{readDocument:async path=>db.docs.get(path)||null}),/personal_authority_invalid/);
});
