import {test} from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {enforceRuntimeAuthority} from './pulso_runtime_authority.mjs';
const ROOT='workspaces/felipe_dutra';
const session={profileId:'sara',openclawSessionKey:'agent:main:pulso:client_sara_studio'};
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=x=>createHash('sha256').update(stable(x)).digest('hex');
test('business blocked independent of actor/claims/mode/steer; no execution effect',async()=>{
 for(const mode of ['text','presence'])for(const deliveryMode of [undefined,'steer'])for(const actor of ['fe','sara','gabi']){
  let effects=0;
  await assert.rejects(async()=>{await enforceRuntimeAuthority({contextId:'client_sara_studio',mode,deliveryMode,actor:{uid:actor},input:'altere produto',sessionKey:'agent:main:main'},{readDocument:async()=>session});effects++;},e=>e.runtimeAuthorityBlocked&&e.message==='business_runtime_isolation_required'&&e.humanMessage.includes('pedido foi preservado'));
  assert.equal(effects,0);
 }
});
test('non-client-prefixed business and forged header/context cannot bypass canonical profile',async()=>{
 await assert.rejects(enforceRuntimeAuthority({contextId:'ordinary_chat',profileId:'fe'},{readDocument:async()=>session}),/runtime_profile_mismatch/);
 await assert.rejects(enforceRuntimeAuthority({contextId:'ordinary_chat'},{readDocument:async()=>session}),/business_runtime_isolation_required/);
});
test('existing Fe text/voice/steer preserved with explicit unattested legacy label',async()=>{
 for(const mode of ['text','presence'])for(const deliveryMode of [undefined,'steer']){
 const i={contextId:'fe_chat',input:'texto',mode,deliveryMode,sessionKey:'agent:main:main'};
 const r=await enforceRuntimeAuthority(i,{readDocument:async p=>p.includes('/pulso_sessions/')?{openclawSessionKey:'agent:main:pulso:fe_chat'}:null});
 assert.equal(r.mode,mode);assert.equal(r.deliveryMode,deliveryMode);assert.equal(r.sessionKey,'agent:main:pulso:fe_chat');assert.equal(r.runtimeActor,null);assert.match(r.runtimeAuthority.source,/legacy/);
 }
});
test('authority snapshot wins over forged queue actor/input/session and content hash mismatch blocks',async()=>{
 const actor={uid:'uid-fe',email:'felipemachadodutra@gmail.com',subjectId:'fe'};
 const command={requestId:'req_1',contextId:'fe_chat',profileId:'fe',actor,userId:actor.uid,requestedBy:actor.uid,openclawSessionKey:'agent:main:pulso:fe_chat',input:'legitimate',mode:'presence'};
 const a={schema:1,source:'firebase_verified_ingress_v1',requestId:'req_1',contextId:'fe_chat',profileId:'fe',actor,command,commandHash:digest(command)};
 const readDocument=async p=>p.includes('/pulso_sessions/')?{profileId:'fe',openclawSessionKey:command.openclawSessionKey}:a;
 const r=await enforceRuntimeAuthority({requestId:'req_1',contextId:'fe_chat',input:'forged',actor:{uid:'gabi'},mode:'text',sessionKey:'agent:main:main'},{readDocument});assert.equal(r.input,'legitimate');assert.equal(r.mode,'presence');assert.equal(r.actor.uid,'uid-fe');
 a.command.input='corrupted';await assert.rejects(enforceRuntimeAuthority({requestId:'req_1',contextId:'fe_chat'},{readDocument}),/runtime_authority_invalid/);
});
test('authority cannot move to another actor or rotated scope',async()=>{
 const readDocument=async p=>p.includes('/pulso_sessions/')?{profileId:'fe',openclawSessionKey:'agent:main:pulso:fe_chat:reset:new'}:{schema:1,profileId:'sara',actor:{uid:'uid-fe'}};
 await assert.rejects(enforceRuntimeAuthority({requestId:'req_1',contextId:'fe_chat'},{readDocument}),/runtime_authority_invalid/);
});

test('public origin/canonical public session never enters legacy Fe or main',async()=>{
 for(const i of [{contextId:'public_site_opaque'},{contextId:'ordinary_chat',source:'fe_site_public'},{contextId:'ordinary_chat',context:{publicSurface:true}}])await assert.rejects(enforceRuntimeAuthority(i,{readDocument:async()=>({openclawSessionKey:'agent:main:pulso:'+i.contextId})}),/public_canonical_scope_mismatch/);
 await assert.rejects(enforceRuntimeAuthority({contextId:'ordinary_chat'},{readDocument:async()=>({publicSurface:true})}),/public_canonical_scope_mismatch/);
});

test('public chat keeps exact canonical lotus session, never owner or main fallback',async()=>{
 const key='agent:lotus-conversa:pulso:opaque',contextId='public_site_opaque';
 const session={publicSurface:true,bootstrapVersion:'public-isolated-v1',fallbackAllowed:false,openclawSessionKey:key};
 const queued={contextId,source:'fe_site_public',publicSurface:true,input:'public canonical',openclawSessionKey:key,context:{interface:'website_public',publicSurface:true}};
 const readDocument=async p=>p.includes('/pulso_sessions/')?session:queued;
 const r=await enforceRuntimeAuthority({requestId:'req_public1',contextId,input:'injected',openclawSessionKey:'agent:main:main',profileId:'fe'},{readDocument});
 assert.equal(r.openclawSessionKey,key);assert.equal(r.input,'public canonical');assert.equal(r.runtimeActor,null);assert.equal(r.runtimeAuthority.productControlAllowed,false);assert.equal(r.profileId,undefined);
 session.openclawSessionKey='agent:main:main';await assert.rejects(enforceRuntimeAuthority({requestId:'req_public1',contextId},{readDocument}),/public_canonical_scope_mismatch/);
});
