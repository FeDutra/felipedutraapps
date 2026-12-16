const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{Readable}=require('node:stream');
const {NATI}=require('./client-profile-domain.cjs');
const {personalProfileIdentity,personalProfileAccess}=require('./client-access-domain.cjs');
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
 const operator=personalProfileAccess(fe,{...NATI,primaryUid:nati.uid},fe.email);assert.equal(operator.subjectId,'fe');assert.equal(operator.role,'operator');assert.equal(operator.access,'personal-operator');
});
test('first verified read provisions only empty personal profile with five Ambientes',async()=>{
 const db=memory(),api=createClientProfilesApi({db,verify:async()=>nati,ownerUid:'uid-fe'}),res=response();
 await api.handle(request({action:'read'}),res,'/api/pulso/client-profiles');assert.equal(res.status,200);
 const payload=JSON.parse(res.body);assert.deepEqual(payload.profiles.map(p=>p.id),['nati']);assert.deepEqual(payload.profiles[0].ambienteIds,['business','studio','self','home','out']);assert.deepEqual(payload.profiles[0].areaIds,[]);assert.deepEqual(payload.profiles[0].contextIds,[]);assert.equal(payload.identity.uid,nati.uid);assert.equal(payload.identity.subjectId,'nati');assert.equal(payload.identity.productControlAllowed,false);
 assert.deepEqual([...db.docs.keys()].filter(k=>k.includes('/pulso_areas/')),[]);assert.deepEqual([...db.docs.keys()].filter(k=>k.includes('/pulso_sessions/')),[]);
 const second=response();await api.handle(request({action:'read'}),second,'/api/pulso/client-profiles');assert.equal([...db.docs.keys()].filter(k=>k.endsWith('/pulso_client_profiles/nati')).length,1);
 await assert.rejects(api.authorize(request({}),'fe'),/perfil não disponível/);
});
test('Fe sees Nati as an operator profile while Nati keeps a single personal profile',async()=>{
 const profile={...NATI,primaryUid:nati.uid},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile}),ownerApi=createClientProfilesApi({db,verify:async()=>fe,ownerUid:fe.uid}),ownerRead=response();
 await ownerApi.handle(request({action:'read'}),ownerRead,'/api/pulso/client-profiles');assert.equal(ownerRead.status,200);let payload=JSON.parse(ownerRead.body),projected=payload.profiles.find(item=>item.id==='nati');assert.ok(projected);assert.equal(projected.access,'personal-operator');assert.equal(projected.accessRole,'operator');assert.equal(projected.primaryUid,nati.uid);
 const selected=response();await ownerApi.handle(request({action:'select',profileId:'nati'}),selected,'/api/pulso/client-profiles');payload=JSON.parse(selected.body);assert.equal(payload.selected,'nati');assert.equal(payload.identity.uid,fe.uid);assert.equal(payload.identity.subjectId,'fe');assert.equal(payload.identity.role,'operator');assert.equal(payload.identity.productControlAllowed,false);assert.equal(payload.canManageAccess,false);
 const natiApi=createClientProfilesApi({db,verify:async()=>nati,ownerUid:fe.uid}),natiRead=response();await natiApi.handle(request({action:'read'}),natiRead,'/api/pulso/client-profiles');payload=JSON.parse(natiRead.body);assert.deepEqual(payload.profiles.map(item=>item.id),['nati']);assert.equal(payload.identity.subjectId,'nati');assert.equal(payload.identity.role,'primary');
});
test('Nati private environments and canonical Fe HOME/OUT reopen for both people without clones',async()=>{
 const profile={...NATI,primaryUid:nati.uid},existingHome={id:'fe_home_existing',profileId:'fe',ambienteIds:['home'],originAmbiente:'home',sharedWithPersonalNati:true,agentId:'main',openclawSessionKey:'agent:main:pulso:fe_home_existing',fallbackAllowed:false,revision:1},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[ROOT+'/pulso_client_profiles/sara']:{id:'sara',kind:'client',ambienteIds:['business','studio']},[ROOT+'/pulso_sessions/client_sara_private']:{id:'client_sara_private',profileId:'sara'},[ROOT+'/pulso_sessions/fe_business_private']:{id:'fe_business_private',profileId:'fe',ambienteIds:['business'],originAmbiente:'business'},[ROOT+'/pulso_sessions/'+existingHome.id]:existingHome});
 const req={headers:{authorization:'Bearer verified'}},natiSessions=createClientSessionsApi({db,verify:async()=>nati}),privateBody={action:'create',profileId:'nati',requestId:'create_nati_private',label:'Base da Nati',originAmbiente:'business',ambienteIds:['business']};
 const privateSession=(await natiSessions.operate(req,privateBody)).session;assert.match(privateSession.id,/^personal_nati_/);assert.equal(privateSession.agentId,'nati');assert.equal(privateSession.personalOwnerUid,nati.uid);assert.equal(privateSession.bootstrapVersion,'personal-isolated-v2');
 const sharedBody={action:'create',profileId:'nati',requestId:'create_nati_home',label:'Casa compartilhada',originAmbiente:'home',ambienteIds:['home','out']},shared=(await natiSessions.operate(req,sharedBody)).session;assert.match(shared.id,/^shared_fe_/);assert.equal(shared.profileId,'fe');assert.equal(shared.personalEnvironmentScope,'shared-owner');assert.ok(db.docs.has(ROOT+'/pulso_sessions/'+shared.id));assert.equal(db.docs.has(PERSONAL_ROOT+'/pulso_sessions/'+shared.id),false);
 await assert.rejects(natiSessions.operate(req,{...sharedBody,requestId:'mixed_scope',ambienteIds:['home','business']}),/mixed_personal_environment_scope/);
 const natiList=(await natiSessions.operate(req,{action:'list',profileId:'nati'})).sessions;assert.deepEqual(new Set(natiList.map(x=>x.id)),new Set([privateSession.id,existingHome.id,shared.id]));assert.equal(natiList.some(x=>x.id==='fe_business_private'||x.id==='client_sara_private'),false);
 const ownerSessions=createClientSessionsApi({db,verify:async()=>fe}),ownerList=(await ownerSessions.operate(req,{action:'list',profileId:'nati'})).sessions;assert.deepEqual(new Set(ownerList.map(x=>x.id)),new Set(natiList.map(x=>x.id)));const createdByFe=(await ownerSessions.operate(req,{...privateBody,requestId:'create_by_fe',label:'Fe ajudando'})).session;assert.equal(createdByFe.createdBy,fe.uid);assert.equal(createdByFe.personalOwnerUid,nati.uid);assert.equal(createdByFe.agentId,'nati');
});
test('personal conversation freezes Nati actor, separate executor and no Fe fallback',async()=>{
 const profile={...NATI,primaryUid:nati.uid},contextId='personal_nati_chat1',session={id:contextId,profileId:'nati',personalScope:true,personalOwnerUid:nati.uid,sharedWithMembers:false,ambienteIds:['business'],originAmbiente:'business',agentId:'nati',openclawSessionKey:'agent:nati:pulso:'+contextId,bootstrapVersion:'personal-isolated-v2',fallbackAllowed:false,revision:1};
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
test('shared HOME runtime keeps canonical data but separates Nati and Fe actors/executors',async()=>{
 const profile={...NATI,primaryUid:nati.uid},contextId='fe_home_shared',session={id:contextId,profileId:'fe',ambienteIds:['home'],originAmbiente:'home',sharedWithPersonalNati:true,agentId:'main',openclawSessionKey:'agent:main:pulso:'+contextId,bootstrapVersion:'personal-shared-environment-v1',fallbackAllowed:false,revision:1},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[ROOT+'/pulso_sessions/'+contextId]:session}),req={headers:{authorization:'Bearer verified'}};
 const natiAuthority=createRuntimeRequestAuthority({db,verify:async()=>nati}),natiInput={requestId:'req_shared_nati',contextId,profileId:'nati',input:'Nati na casa'};await natiAuthority.submit(req,natiInput);const natiFrozen=db.docs.get(ROOT+'/pulso_request_authorities/'+natiInput.requestId),natiQueue=db.docs.get(ROOT+'/pulso_requests/'+natiInput.requestId);assert.equal(natiFrozen.source,'firebase_verified_personal_shared_ingress_v1');assert.equal(natiFrozen.command.agentId,'nati');assert.equal(natiQueue.profileId,'fe');assert.equal(natiQueue.effectiveProfileId,'nati');assert.equal(natiQueue.sharedPersonalEnvironment,true);
 const feAuthority=createRuntimeRequestAuthority({db,verify:async()=>fe}),feInput={requestId:'req_shared_fe',contextId,profileId:'nati',input:'Fe ajudando na casa'};await feAuthority.submit(req,feInput);const feFrozen=db.docs.get(ROOT+'/pulso_request_authorities/'+feInput.requestId);assert.equal(feFrozen.actor.subjectId,'fe');assert.equal(feFrozen.actor.role,'operator');assert.equal(feFrozen.command.agentId,'main');
 const {enforceRuntimeAuthority}=await import('../runtime-candidate/trusted-member-pilot/pulso_runtime_authority.mjs');for(const [input,uid,agent] of [[natiInput,nati.uid,'nati'],[feInput,fe.uid,'main']]){const restored=await enforceRuntimeAuthority({...input,input:'forjado'},{readDocument:async path=>db.docs.get(path)||null});assert.equal(restored.runtimeActor.uid,uid);assert.equal(restored.agentId,agent);assert.equal(restored.runtimeAuthority.sharedEnvironment,true);assert.equal(restored.runtimeAuthority.productControlAllowed,false);}
});

test('personal second message ignores unrelated root model telemetry instead of rejecting canonical session',async()=>{
 const profile={...NATI,primaryUid:nati.uid},contextId='personal_nati_second',session={id:contextId,profileId:'nati',personalScope:true,personalOwnerUid:nati.uid,sharedWithMembers:false,ambienteIds:['business'],originAmbiente:'business',agentId:'nati',openclawSessionKey:'agent:nati:pulso:'+contextId,bootstrapVersion:'personal-isolated-v2',fallbackAllowed:false,revision:1};
 const db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[PERSONAL_ROOT+'/pulso_sessions/'+contextId]:session,[ROOT+'/pulso_sessions/'+contextId]:{selectedModelId:'telemetry-only'}});
 const authority=createRuntimeRequestAuthority({db,verify:async()=>fe});
 const result=await authority.submit({headers:{authorization:'Bearer verified'}},{requestId:'req_nati_second',contextId,profileId:'nati',input:'Segunda mensagem'});
 assert.equal(result.actor.subjectId,'fe');assert.ok(db.docs.has(PERSONAL_ROOT+'/pulso_requests/req_nati_second'));assert.equal(db.docs.has(ROOT+'/pulso_requests/req_nati_second'),false);
});


test('Fe writing from his own profile preserves shared HOME request visibility without changing his identity',async()=>{
 const contextId='owner_shared_home',session={id:contextId,profileId:'fe',ambienteIds:['home'],originAmbiente:'home',sharedWithPersonalNati:true,agentId:'main',openclawSessionKey:'agent:main:pulso:'+contextId},db=memory({[ROOT+'/pulso_sessions/'+contextId]:session});
 const authority=createRuntimeRequestAuthority({db,verify:async()=>fe,owner:async()=>fe});
 await authority.submit({headers:{authorization:'Bearer verified'}},{requestId:'req_owner_home',contextId,profileId:'fe',input:'Fe na casa'});
 const queued=db.docs.get(ROOT+'/pulso_requests/req_owner_home');
 assert.equal(queued.sharedWithPersonalNati,true);assert.equal(queued.profileId,'fe');assert.equal(queued.actor.subjectId,'fe');assert.equal(queued.actor.role,'owner');assert.equal(queued.agentId,'main');assert.deepEqual(queued.ambienteIds,['home']);
});

test('empty environment opens one canonical personal context for Nati and Fe operator across retries',async()=>{
 const profile={...NATI,primaryUid:nati.uid},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile}),req={headers:{authorization:'Bearer verified'}};
 const apiNati=createClientSessionsApi({db,verify:async()=>nati}),apiFe=createClientSessionsApi({db,verify:async()=>fe});
 const results=await Promise.all([apiNati.operate(req,{action:'ensureEnvironment',profileId:'nati',ambiente:'studio'}),apiFe.operate(req,{action:'ensureEnvironment',profileId:'nati',ambiente:'studio'})]);
 assert.equal(results[0].session.id,results[1].session.id);assert.equal(results[0].session.id,'personal_nati_environment_studio');assert.equal(results[0].session.agentId,'nati');assert.equal(db.docs.has(ROOT+'/pulso_sessions/'+results[0].session.id),false);
 const again=await apiNati.operate(req,{action:'ensureEnvironment',profileId:'nati',ambiente:'studio'});assert.equal(again.session.id,results[0].session.id);
 assert.equal([...db.docs.keys()].filter(p=>p.startsWith(PERSONAL_ROOT+'/pulso_sessions/')).length,1);
});
test('shared empty OUT adopts one context for Fe own profile and Nati; existing CASA is reused',async()=>{
 const profile={...NATI,primaryUid:nati.uid},home={id:'casa_horta',profileId:'fe',sharedWithPersonalNati:true,originAmbiente:'home',ambienteIds:['home'],label:'horta'},db=memory({[ROOT+'/pulso_client_profiles/nati']:profile,[ROOT+'/pulso_sessions/casa_horta']:home}),req={headers:{authorization:'Bearer verified'}};
 const owner=createClientSessionsApi({db,verify:async()=>fe,owner:async()=>fe}),personal=createClientSessionsApi({db,verify:async()=>nati,owner:async()=>fe});
 const [a,b]=await Promise.all([owner.operate(req,{action:'ensureEnvironment',profileId:'fe',ambiente:'out'}),personal.operate(req,{action:'ensureEnvironment',profileId:'nati',ambiente:'out'})]);assert.equal(a.session.id,b.session.id);assert.equal(a.session.profileId,'fe');assert.equal(a.session.sharedWithPersonalNati,true);
 const reused=await personal.operate(req,{action:'ensureEnvironment',profileId:'nati',ambiente:'home'});assert.equal(reused.session.id,'casa_horta');assert.equal(reused.session.label,'horta');
 await assert.rejects(()=>personal.operate(req,{action:'ensureEnvironment',profileId:'fe',ambiente:'self'}),/verified_owner_required/);
});
