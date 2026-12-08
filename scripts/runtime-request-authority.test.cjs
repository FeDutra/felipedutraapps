'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');const{Readable}=require('node:stream');
const {createRuntimeRequestAuthority,ROOT}=require('./runtime-request-authority.cjs');
const owner={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true};
function store(){const docs=new Map([[`${ROOT}/pulso_sessions/fe_chat`,{profileId:'fe',openclawSessionKey:'agent:main:pulso:fe_chat'}],[`${ROOT}/pulso_sessions/client_sara_studio`,{profileId:'sara',openclawSessionKey:'agent:main:pulso:client_sara_studio'}]]);const snap=p=>({exists:docs.has(p),data:()=>docs.get(p)});const db={doc:p=>({path:p,get:async()=>snap(p)}),runTransaction:async f=>{const writes=[];const result=await f({get:async r=>snap(r.path),create:(r,v)=>{if(docs.has(r.path))throw Error('exists');writes.push([r.path,structuredClone(v)]);}});for(const [p,v]of writes)docs.set(p,v);return result;}};return {db,docs};}
function fixture(who=owner){const s=store();return {...s,api:createRuntimeRequestAuthority({db:s.db,verify:async()=>who,owner:async()=>owner})};}
const req=()=>({headers:{authorization:'Bearer token'},pulsoVerifiedUser:{...owner,uid:'forged'}});
const input=(contextId='fe_chat')=>({requestId:'req_authority1',contextId,input:'converse comigo',mode:'presence',actor:{uid:'forged'},userId:'forged',openclawSessionKey:'agent:main:main',context:{clientProfile:{id:'fe'}}});
test('verified ingress atomically stores immutable actor and executable snapshot, never token',async()=>{
 const {api,docs}=fixture();const r=await api.submit(req(),input());assert.equal(r.actor.uid,owner.uid);
 const a=docs.get(`${ROOT}/pulso_request_authorities/req_authority1`),q=docs.get(`${ROOT}/pulso_requests/req_authority1`);
 assert.equal(a.command.openclawSessionKey,'agent:main:pulso:fe_chat');assert.equal(a.command.mode,'presence');assert.equal(a.command.context.clientProfile,undefined);assert.equal(q.status,'queued_for_openclaw');assert.equal(q.requestedBy,owner.uid);assert.equal(q.actor.uid,owner.uid);assert.equal(JSON.stringify(a).includes('Bearer'),false);
 assert.deepEqual(await api.submit(req(),input()),r);await assert.rejects(api.submit(req(),{...input(),input:'different'}),e=>e.status===409);
});
test('Fe in Sara cannot queue generic runtime or use profile/header override',async()=>{
 const {api,docs}=fixture();for(const i of [input('client_sara_studio'),{...input('client_sara_studio'),profileId:'fe'}])await assert.rejects(api.submit(req(),i),e=>e.status===403);
 await assert.rejects(api.submit({headers:{authorization:'Bearer token','x-pulso-client-profile':'sara'}},input()),/profile_claim_mismatch/);assert.equal([...docs.keys()].some(p=>p.includes('/pulso_request_authorities/')),false);
});
test('Sara/Gabi or divergent UID cannot become Fe via body or request cache',async()=>{
 for(const who of [{...owner,uid:'uid-other'},{uid:'uid-sara',email:'sara@example.test',email_verified:true},{uid:'uid-gabi',email:'gabi@example.test',email_verified:true}])await assert.rejects(fixture(who).api.submit(req(),{...input(),profileId:'fe'}),/owner_identity_required/);
});
test('canonical missing/archived/session collision rejected; no main fallback',async()=>{
 const {api,docs}=fixture();await assert.rejects(api.submit(req(),input('missing')),/canonical_session_required/);
 docs.set(`${ROOT}/pulso_sessions/fe_chat`,{profileId:'fe',openclawSessionKey:'agent:main:pulso:fe_chatCollision'});await assert.rejects(api.submit(req(),input()),/canonical_runtime_required/);
 docs.set(`${ROOT}/pulso_sessions/fe_chat`,{profileId:'fe',archived:true});await assert.rejects(api.submit(req(),input()),/canonical_session_required/);
});
test('registered handler returns useful denial and does not queue business',async()=>{
 const {api,docs}=fixture(),r=Readable.from([JSON.stringify(input('client_sara_studio'))]);Object.assign(r,req(),{method:'POST'});let status,body;const out={writeHead:s=>status=s,end:x=>body=JSON.parse(x)};
 assert.equal(await api.handle(r,out,'/api/pulso/runtime-requests'),true);assert.equal(status,403);assert.equal(body.error,'business_runtime_isolation_required');assert.equal([...docs.keys()].filter(x=>x.includes('req_authority1')).length,0);
});
module.exports={store,owner,input};

test('ingress rejects not-yet-integrated attachment authority explicitly instead of losing extraction',async()=>{
 await assert.rejects(fixture().api.submit(req(),{...input(),attachments:[{id:'audio1'}]}),/attachment_authority_not_integrated/);
});
test('ingress -> real worker build_payload -> adapter restores immutable identity and input',async()=>{
 const {api,docs}=fixture();await api.submit(req(),input());
 const queued=docs.get(`${ROOT}/pulso_requests/req_authority1`);
 const serialized=JSON.stringify({...queued,createdAt:undefined,requestedAt:undefined,updatedAt:undefined,input:'tampered after admission',actor:{uid:'uid-gabi'}});
 const py=`import ast,json,sys\np='/root/.openclaw/workspace/scripts/pulso_firestore_worker.py'\nt=ast.parse(open(p).read())\nf=next(n for n in t.body if isinstance(n,ast.FunctionDef) and n.name=='build_payload')\nns={'MAX_INPUT_CHARS':0,'iso_now':lambda:'test'}\nexec(compile(ast.Module(body=[f],type_ignores=[]),p,'exec'),ns)\nprint(json.dumps(ns['build_payload']('req_authority1',json.loads(sys.stdin.read()))))`;
 const result=require('node:child_process').spawnSync('python3',['-c',py],{input:serialized,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const payload=JSON.parse(result.stdout);assert.equal(payload.input,'tampered after admission');assert.equal(payload.actor,undefined);
 const {enforceRuntimeAuthority}=await import('../runtime-candidate/scripts/pulso_runtime_authority.mjs');
 const restored=await enforceRuntimeAuthority(payload,{readDocument:async path=>docs.get(path)||null});
 assert.equal(restored.input,input().input);assert.equal(restored.actor.uid,owner.uid);assert.equal(restored.mode,'presence');assert.equal(restored.openclawSessionKey,'agent:main:pulso:fe_chat');
});

test('authority preserves working object, Presence and execution target without accepting forged authority fields',async()=>{
 const {api,docs}=fixture();await api.submit(req(),{...input(),messageId:'message1',executionTarget:{mode:'auto'},contextWindow:[{role:'user',text:'previous'}],context:{userName:'Fe',currentRoute:'/pulso/live',reusableContext:{objectId:'document1'},clientProfile:{id:'sara'}},runtimeAuthority:{source:'forged'}});
 const c=docs.get(`${ROOT}/pulso_request_authorities/req_authority1`).command;
 assert.equal(c.messageId,'message1');assert.equal(c.context.reusableContext.objectId,'document1');assert.deepEqual(c.executionTarget,{mode:'auto'});assert.equal(c.contextWindow.length,1);assert.equal(c.mode,'presence');assert.equal(c.runtimeAuthority,undefined);assert.equal(c.context.clientProfile,undefined);assert.equal(c.actor.uid,owner.uid);
});
