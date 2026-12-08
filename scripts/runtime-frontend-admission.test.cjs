const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function fixture({status=200,attachments=false}={}) {
 const calls={legacy:0,fetch:[],read:[]};const request={id:'req_transport',status:'queued_for_openclaw'};
 const source=ts.transpileModule(fs.readFileSync('src/apps/pulso/services/lotusOpenClawClient.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};vm.runInNewContext(source,{exports,require:name=>{
  if(name.includes('clientProfiles'))return {getClientProfile:()=>({id:'fe',kind:'personal'}),clientProfileContext:()=>({id:'fe'})};
  if(name.includes('requestsService'))return {requestsService:{createRequest:async()=>{calls.legacy++;return request;},getRequest:async id=>{calls.read.push(id);return request;}}};
  if(name.includes('authService'))return {authService:{}};
  if(name.includes('workbenchTransport'))return {workbenchFetch:async(path,init)=>{calls.fetch.push({path,body:JSON.parse(init.body)});return {ok:status===200,status,json:async()=>status===200?{id:request.id}:{error:'business_runtime_isolation_required'}};}};
  throw Error(name);
 },Date,Intl,setTimeout});
 return {calls,client:exports.lotusOpenClawClient,payload:{requestId:request.id,userId:'fe',source:'pulso_live',mode:'voice',originMode:'presence',input:'continue aqui',timestamp:new Date().toISOString(),conversationId:'conv_personal',contextId:'personal',messageId:'msg_transport',approvalMode:'proposal_only',context:{userName:'Fe',currentRoute:'/pulso/live',locale:'pt-BR',timezone:'America/Sao_Paulo',interface:'pulso',reusableContext:{objectId:'document1'}},contextWindow:[],executionTarget:{mode:'auto'},attachments:attachments?[{id:'audio1'}]:[]}};
}
test('text/Presence use protected transport and preserve conversation, object and device metadata',async()=>{
 const f=fixture();await f.client.queueRequest(f.payload);assert.equal(f.calls.legacy,0);assert.deepEqual(f.calls.read,['req_transport']);const {path,body}=f.calls.fetch[0];assert.equal(path,'/api/pulso/runtime-requests');assert.equal(body.originMode,'presence');assert.equal(body.context.reusableContext.objectId,'document1');assert.equal(body.executionTarget.mode,'auto');assert.equal(body.contextId,'personal');
});
test('denied protected transport never falls back to browser queue or reads unrelated request',async()=>{
 const f=fixture({status:403});await assert.rejects(f.client.queueRequest(f.payload),/texto foi preservado/);assert.equal(f.calls.legacy,0);assert.equal(f.calls.read.length,0);
});
test('existing attachment extraction remains on owner-only queue instead of being silently dropped',async()=>{
 const f=fixture({attachments:true});await f.client.queueRequest(f.payload);assert.equal(f.calls.legacy,1);assert.equal(f.calls.fetch.length,0);
});
