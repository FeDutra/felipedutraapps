const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream');
const {SARA,FE,validatePatch}=require('./client-profile-domain.cjs');
const {createClientProfileBoundary}=require('./client-profile-boundary.cjs');
function req(body,profile='sara'){const r=Readable.from([Buffer.from(JSON.stringify(body))]);Object.assign(r,{url:'/api/pulso/eixo',method:'POST',headers:{authorization:'Bearer test','x-pulso-client-profile':profile},socket:{}});return r;}
function res(){return {status:0,body:'',writeHead(n){this.status=n},end(s){this.body=s}};}
const ownerAccess={schema:1,uid:'owner',email:'felipemachadodutra@gmail.com',profileId:'sara',role:'owner',status:'active',dataOwnerUid:'owner'};
const services={verify:async()=>({uid:'owner'}),authorize:async(req,id)=>({...ownerAccess,profileId:id}),get:async id=>id==='sara'?SARA:FE};
const session=async id=>id==='client_sara_business'?{profileId:'sara'}:id==='trabalho_sara-perondi'?{profileId:undefined}:null;
test('profile boundary accepts canonical Sara context but not legacy/context prefix impostor',async()=>{const guard=createClientProfileBoundary({profiles:services,session});for(const id of ['trabalho_sara-perondi','client_sara_invented','pulso_business']){const out=res();assert.equal(await guard(req({contextId:id}),out,'/api/pulso/eixo'),null);assert.equal(out.status,403);}const out=res(),r=await guard(req({contextId:'client_sara_business'}),out,'/api/pulso/eixo');assert.equal(r.pulsoClientProfile.id,'sara');let raw='';for await(const b of r)raw+=b;assert.equal(JSON.parse(raw).contextId,'client_sara_business');});
test('global accounts never inherited, unknown routes fail without contacting adapter',async()=>{const guard=createClientProfileBoundary({profiles:services,session});for(const path of ['/api/pulso/lastro/snapshot','/api/pulso/vinculo/crm','/api/pulso/mail-connections']){const out=res();assert.equal(await guard(req({}),out,path),null);assert.equal(out.status,409);assert.match(out.body,/nenhuma conta pessoal/);}});
test('legacy owner unaffected; absent profile auth rejected',async()=>{const r=req({},'fe');assert.equal(await createClientProfileBoundary({profiles:services,session})(r,res(),'/api/pulso/eixo'),r);const out=res();await createClientProfileBoundary({profiles:{...services,authorize:async()=>{throw Object.assign(Error('no'),{status:401})}},session})(req({}),out,'/api/pulso/eixo');assert.equal(out.status,401);});
test('setup patch cannot change ownership, sources, capabilities or profile links',()=>{const p=validatePatch({...SARA,kind:'owner',capabilities:'none',linkedProjectIds:['foreign']});assert.deepEqual(Object.keys(p).sort(),['businessName','setup']);assert.throws(()=>validatePatch({...SARA,setup:{...SARA.setup,voice:undefined}}));});
const {createEixoApi}=require('./eixo-api.cjs');
test('EIXO returns only linked projects/tasks, rejects foreign task writes before engine mutation',async()=>{const calls=[];const engine={run:async x=>{calls.push(x);if(x.action==='getTask')return {id:x.taskId,project_id:x.taskId==='ours'?SARA.linkedProjectIds[0]:'foreign'};return {projects:[{id:SARA.linkedProjectIds[0]},{id:'foreign'}],tasks:[{id:'ours',project_id:SARA.linkedProjectIds[0]},{id:'foreign-task',project_id:'foreign'}],reminders:[],agents:['forja','designer']}}};const handler=createEixoApi({verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true}),engine});const r=req({action:'read',contextId:'client_sara_business'});r.pulsoClientProfile=SARA;const out=res();await handler(r,out,'/api/pulso/eixo');const data=JSON.parse(out.body);assert.equal(data.projects.length,1);assert.deepEqual(data.agents,['forja','designer']);assert.equal(data.tasks[0].id,'ours');const bad=req({action:'saveTask',taskId:'foreign'});bad.pulsoClientProfile=SARA;const rejected=res();await handler(bad,rejected,'/api/pulso/eixo');assert.equal(rejected.status,409);assert.equal(calls.filter(x=>x.action==='saveTask').length,0);});
const {createPresenceKnowledgeApi}=require('./presence-knowledge-api.cjs');
test('Presence client bootstrap and memory never read Fe files or invoke global connectors',async()=>{let calls=0;const h=createPresenceKnowledgeApi({verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true}),session:async()=>({profileId:'sara',openclawSessionKey:'agent:main:pulso:client_sara_business'}),run:async()=>{calls++;throw Error('must not execute')},rpc:async()=>{calls++;throw Error('must not execute')}});for(const source of ['bootstrap','memory']){const r=req({contextId:'client_sara_business',source});r.pulsoClientProfile=SARA;const out=res();await h(r,out,'/api/pulso/presence/knowledge');assert.equal(out.status,200);assert.match(out.body,/Sara|SARA|sara/);assert.doesNotMatch(out.body,/Nati|filhas|USER\.md/);}const r=req({contextId:'client_sara_business',source:'notion',pageId:'12345678901234567890123456789012'});r.pulsoClientProfile=SARA;const out=res();await h(r,out,'/api/pulso/presence/knowledge');assert.equal(out.status,403);assert.equal(calls,0);});
test('audio transcription boundary preserves exact binary stream and MIME',async()=>{const body=Buffer.from([0,255,123,34,128,1]);const r=Readable.from([body]);Object.assign(r,{url:'/api/pulso/transcribe',method:'POST',headers:{'content-type':'audio/webm','x-pulso-client-profile':'sara',authorization:'Bearer test'},socket:{}});const out=await createClientProfileBoundary({profiles:services,session})(r,res(),'/api/pulso/transcribe');assert.equal(out,r);const parts=[];for await(const b of out)parts.push(b);assert.deepEqual(Buffer.concat(parts),body);assert.equal(out.headers['content-type'],'audio/webm');});

const {createClientProfilesApi}=require('./client-profiles-api.cjs');
test('profile bootstrap is idempotent, setup persists with revision and does not modify legacy',async()=>{
 const docs=new Map([['workspaces/felipe_dutra/pulso_sessions/trabalho_sara-perondi',{id:'trabalho_sara-perondi',label:'SARA PERONDI'}]]);
 const ref=p=>({path:p,get:async()=>({exists:docs.has(p),data:()=>docs.get(p)}),set:async d=>docs.set(p,{...docs.get(p),...d})});
 const db={doc:ref,runTransaction:async fn=>fn({get:async r=>r.get(),set:(r,d)=>docs.set(r.path,d),create:(r,d)=>{assert.equal(docs.has(r.path),false);docs.set(r.path,d)},update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})})};
 const h=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})}).handle;
 for(let n=0;n<2;n++){const out=res();await h(req({action:'read'}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);assert.equal(JSON.parse(out.body).profiles.length,6);}
 assert.equal(docs.size,43);const old=docs.get('workspaces/felipe_dutra/pulso_sessions/trabalho_sara-perondi');assert.deepEqual(old,{id:'trabalho_sara-perondi',label:'SARA PERONDI'});
 const save={action:'save',profileId:'sara',revision:1,businessName:'Escola das Visionárias',setup:{...SARA.setup,objective:'planejamento revisado'}};const out=res();await h(req(save),out,'/api/pulso/client-profiles');assert.equal(out.status,200);assert.equal(JSON.parse(out.body).profiles[1].revision,2);assert.equal(JSON.parse(out.body).profiles[1].setup.objective,'planejamento revisado');const conflict=res();await h(req(save),conflict,'/api/pulso/client-profiles');assert.equal(conflict.status,409);
});
test('owner profile reads use one batch and do not reload the same profile set twice',async()=>{
 const docs=new Map(),counters={getAll:0,get:0};
 const ref=p=>({path:p,get:async()=>{counters.get++;return {exists:docs.has(p),data:()=>docs.get(p)}},set:async d=>docs.set(p,{...docs.get(p),...d})});
 const db={doc:ref,getAll:async(...refs)=>{counters.getAll++;return refs.map(r=>({exists:docs.has(r.path),data:()=>docs.get(r.path)}));},runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d)=>docs.set(r.path,d),create:(r,d)=>docs.set(r.path,d),update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})})};
 const api=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})});
 const first=res();await api.handle(req({action:'read'}),first,'/api/pulso/client-profiles');assert.equal(first.status,200);
 counters.getAll=0;counters.get=0;
 const read=res();await api.handle(req({action:'read'}),read,'/api/pulso/client-profiles');assert.equal(read.status,200);assert.equal(counters.getAll,1);assert.equal(counters.get,1);
 counters.getAll=0;counters.get=0;
 const select=res();await api.handle(req({action:'select',profileId:'bruno'}),select,'/api/pulso/client-profiles');assert.equal(select.status,200);assert.equal(counters.getAll,1);assert.equal(counters.get,1);
});
test('miniapp subroutes keep streams and verify all context carriers without global fallback',async()=>{
 const guard=createClientProfileBoundary({profiles:services,session});
 for(const path of ['/api/miniapps/autoclip/upload/source','/api/miniapps/meetily/upload/audio']){
  const bytes=Buffer.from([0,128,255,12]),r=Readable.from([bytes]);Object.assign(r,{url:path,method:'POST',headers:{'content-type':'video/mp4','x-pulso-client-profile':'sara','x-pulso-context-id':'client_sara_business'},socket:{}});
  const out=await guard(r,res(),path);assert.equal(out,r);const parts=[];for await(const b of out)parts.push(b);assert.deepEqual(Buffer.concat(parts),bytes);
 }
 for(const path of ['/api/miniapps/autoclip/render','/api/miniapps/corvo/simulate','/api/miniapps/meetily/import']){const r=req({contextId:'client_sara_business'});r.url=path;assert.equal((await guard(r,res(),path)).pulsoClientProfile.id,'sara');}
 for(const app of ['autoclip','corvo','meetily']){const path='/api/miniapps/'+app+'/status',r=req({});r.url=path;r.method='GET';assert.equal((await guard(r,res(),path)).pulsoClientProfile.id,'sara');}
 const r=req({contextId:'client_sara_business'});r.headers['x-pulso-context-id']='pulso_business';const rejected=res();assert.equal(await guard(r,rejected,'/api/miniapps/autoclip/render'),null);assert.equal(rejected.status,403);
 const foreign=req({});foreign.url='/api/miniapps/autoclip/status?objectId=x&contextId=pulso_business';foreign.method='GET';const denied=res();assert.equal(await guard(foreign,denied,'/api/miniapps/autoclip/status'),null);assert.equal(denied.status,403);
});

test('Ju and Bruno own bootstrap, revisions and data stay separate from Sara and Fe',async()=>{
 const docs=new Map(),ref=p=>({path:p,get:async()=>({exists:docs.has(p),data:()=>docs.get(p)}),set:async d=>docs.set(p,{...docs.get(p),...d})});
 const db={doc:ref,runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d)=>docs.set(r.path,d),create:(r,d)=>{assert.equal(docs.has(r.path),false);docs.set(r.path,d)},update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})})};
 const api=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})});const out=res();await api.handle(req({action:'read'}),out,'/api/pulso/client-profiles');const profiles=JSON.parse(out.body).profiles;assert.deepEqual(profiles.map(p=>p.id),['fe','sara','ju','bruno','mena','despertar']);
 for(const p of profiles.filter(p=>p.kind==='client')){assert.ok(p.contextIds.every(id=>docs.get('workspaces/felipe_dutra/pulso_sessions/'+id)?.profileId===p.id));assert.deepEqual(p.modelBindings,[]);}
 const ju=profiles.find(p=>p.id==='ju'),saved=res();await api.handle(req({action:'save',profileId:'ju',revision:1,businessName:ju.businessName,setup:{...ju.setup,objective:'objetivo de teste isolado'}}),saved,'/api/pulso/client-profiles');assert.equal(saved.status,200);assert.equal((await api.get('ju')).revision,2);assert.equal((await api.get('sara')).revision,1);assert.equal((await api.get('bruno')).revision,1);assert.match((await api.get('bruno')).sources[0].url,/b2c115d1/);
});

test('profile bootstrap coalesces concurrent reads without caching editable data and retries failures',async()=>{
 const docs=new Map();let transactions=0,fail=true;
 const ref=p=>({path:p,get:async()=>({exists:docs.has(p),data:()=>docs.get(p)}),set:async d=>docs.set(p,{...docs.get(p),...d})});
 const db={doc:ref,runTransaction:async fn=>{transactions++;await new Promise(r=>setTimeout(r,2));if(fail){fail=false;throw Error('temporary store outage');}return fn({get:r=>r.get(),set:(r,d)=>docs.set(r.path,d),create:(r,d)=>{assert.equal(docs.has(r.path),false);docs.set(r.path,d)},update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})});}};
 const api=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})});
 const failed=res();await api.handle(req({action:'read'}),failed,'/api/pulso/client-profiles');assert.equal(failed.status,409);
 const results=await Promise.all(Array.from({length:6},async()=>{const out=res();await api.handle(req({action:'read'}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);return JSON.parse(out.body);}));
 assert.equal(transactions,6);assert.ok(results.every(r=>r.profiles.some(p=>p.id==='mena')));
 const key='workspaces/felipe_dutra/pulso_client_profiles/mena';docs.set(key,{...docs.get(key),businessName:'MENA · edição externa',revision:2});
 const current=res();await api.handle(req({action:'read'}),current,'/api/pulso/client-profiles');assert.equal(JSON.parse(current.body).profiles.find(p=>p.id==='mena').revision,2);assert.equal(transactions,6);
});

test('source attachment is additive, revisioned, isolated and does not change account bindings',async()=>{
 const docs=new Map(),ref=p=>({path:p,get:async()=>({exists:docs.has(p),data:()=>docs.get(p)}),set:async d=>docs.set(p,{...docs.get(p),...d})});
 const db={doc:ref,runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d)=>docs.set(r.path,d),create:(r,d)=>docs.set(r.path,d),update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})})};
 const api=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})});
 const call=async input=>{const out=res();await api.handle(req(input),out,'/api/pulso/client-profiles');return out;};
 await call({action:'read'});const before=structuredClone(await api.get('mena')),sara=structuredClone(await api.get('sara'));
 const input={action:'appendSources',profileId:'mena',revision:1,sources:[{label:'proposta revisada',url:'https://example.com/mena/project'}, {...before.sources[0],label:'must not relabel'}]};
 assert.equal((await call(input)).status,200);const after=await api.get('mena');assert.equal(after.revision,2);assert.deepEqual(after.sources.slice(0,before.sources.length),before.sources);assert.deepEqual(after.modelBindings,before.modelBindings);assert.deepEqual(await api.get('sara'),sara);
 assert.equal((await call(input)).status,409);assert.equal((await call({...input,revision:2})).status,200);assert.equal((await api.get('mena')).revision,2);
 for(const url of ['file:///private/file','javascript:alert(1)','https://user:secret@example.com/private'])assert.equal((await call({...input,revision:2,sources:[{label:'invalid',url}]})).status,409);
 assert.equal((await api.get('mena')).revision,2);assert.deepEqual(docs.get('workspaces/felipe_dutra/pulso_client_profiles/mena/revisions/1').sources,before.sources);
});

test('client source library requires canonical profile context before consulting catalog',async()=>{const guard=createClientProfileBoundary({profiles:services,session});for(const context of ['pulso_studio','client_sara_invented','']){const r=req({});r.method='GET';r.url='/api/miniapps/studio-library?contextId='+context;const out=res();assert.equal(await guard(r,out,'/api/miniapps/studio-library'),null);assert.equal(out.status,403);}const r=req({});r.method='GET';r.url='/api/miniapps/studio-library?contextId=client_sara_business';assert.equal(await guard(r,res(),'/api/miniapps/studio-library'),r);});


test('profile API distinguishes invalid session from missing backend dependencies without exposing details',async()=>{
 for(const code of ['auth/id-token-expired','auth/argument-error','auth/invalid-id-token','auth/id-token-revoked']){
  const api=createClientProfilesApi({verify:async()=>{throw Object.assign(Error('private token must not be disclosed'),{code});}}),out=res();
  await api.handle(req({action:'select',profileId:'sara'}),out,'/api/pulso/client-profiles');
  assert.equal(out.status,401);assert.match(out.body,/sessão não confirmada/);assert.ok(!out.body.includes('private token'));
 }
 for(const [code,message] of [['MODULE_NOT_FOUND',"Cannot find module 'firebase-admin/firestore'"],['app/invalid-credential','private key credentials'],['auth/internal-error','Failed to obtain Firebase token']]){
  const api=createClientProfilesApi({verify:async()=>{throw Object.assign(Error(message),{code});}}),out=res();
  await api.handle(req({action:'select',profileId:'sara'}),out,'/api/pulso/client-profiles');
  assert.equal(out.status,503);assert.match(out.body,/não é necessário refazer login/);assert.ok(!out.body.includes(message));assert.ok(!out.body.includes('sessão não confirmada'));
 }
});
