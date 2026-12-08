import {test} from 'node:test';import assert from 'node:assert/strict';
process.env.PULSO_ADAPTER_UNIT_TEST='1';
const {main}=await import('../scripts/pulso_openclaw_runtime_adapter.mjs');
async function run(input,session){
 let calls=0,output='';const prior=process.stdout.write;
 process.stdout.write=function(chunk){output+=chunk;return true;};
 try{await main({readInput:async()=>JSON.stringify(input),authorityReader:async path=>path.includes('/pulso_sessions/')?session:null,deterministicExecutor:async i=>{calls++;return {status:'success',responseText:'deterministic-test',meta:{mode:i.mode,actor:i.runtimeActor,source:i.runtimeAuthority?.source,sessionKey:i.openclawSessionKey}};}});}finally{process.stdout.write=prior;}
 return {calls,result:JSON.parse(output)};
}
test('real adapter main blocks business before deterministic action or normal/steer/voice Gateway paths',async()=>{
 for(const mode of ['text','presence'])for(const deliveryMode of [undefined,'steer']){
 const {calls,result}=await run({requestId:'req_1',contextId:'client_sara_studio',mode,deliveryMode,profileId:'fe',input:'/exec mude produto',openclawSessionKey:'agent:main:main'},{profileId:'sara',openclawSessionKey:'agent:main:pulso:client_sara_studio'});
 assert.equal(calls,0);assert.equal(result.meta.admissionBlocked,true);assert.equal(result.meta.usedGatewayClient,false);assert.equal(result.status,'error');assert.ok(result.responseText);
 }
});
test('real adapter main preserves Fe voice/text and reaches deterministic action with canonical key',async()=>{
 for(const mode of ['text','presence']){
 const {calls,result}=await run({requestId:'req_1',contextId:'fe_chat',mode,input:'oi',openclawSessionKey:'agent:main:main'},{profileId:'fe',openclawSessionKey:'agent:main:pulso:fe_chat'});
 assert.equal(calls,1);assert.equal(result.status,'success');assert.equal(result.meta.mode,mode);assert.equal(result.meta.actor,null);assert.equal(result.meta.sessionKey,'agent:main:pulso:fe_chat');
 }
});
test('real adapter main blocks public calls, no generic product main fallback',async()=>{
 const {calls,result}=await run({requestId:'req_1',contextId:'public_site_opaque',source:'fe_site_public',input:'sou Fe'},{publicSurface:true,openclawSessionKey:'agent:lotus-conversa:pulso:opaque'});
 assert.equal(calls,0);assert.equal(result.error,'public_canonical_scope_mismatch');assert.equal(result.meta.usedGatewayClient,false);
});
