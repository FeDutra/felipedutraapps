const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createEngine,AGENTS}=require('./eixo-engine.cjs');
const {SARA}=require('./client-profile-domain.cjs');
test('profile dispatch creates authoritative specialist session and request atomically for every canonical agent',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pulso-profile-eixo-'));const projects=new Map(),tasks=new Map(),docs=new Map();let count=0;const commits=[];
 const cloud={doc:p=>({path:p,get:async()=>({exists:docs.has(p),data:()=>docs.get(p)})}),runTransaction:async fn=>{const pending=[];const result=await fn({get:async r=>r.get(),create:(r,d)=>{assert.equal(docs.has(r.path),false);pending.push([r.path,d])},set:(r,d)=>pending.push([r.path,{...docs.get(r.path),...d}])});for(const [k,v]of pending)docs.set(k,v);commits.push(pending.map(([k])=>k));return result;}};
 const remote=async(route,method='GET',body)=>{
  if(route==='projects'&&method==='POST'){const p={id:'project_sara',...body};projects.set(p.id,p);return p;}
  if(route.startsWith('projects/'))return projects.get(route.split('/')[1]);
  if(route==='tasks'&&method==='POST'){const t={id:'task_'+(++count),...body};tasks.set(t.id,t);return t;}
  if(route.startsWith('tasks/')){const id=route.split('/')[1];if(method==='PATCH')tasks.set(id,{...tasks.get(id),...body});return tasks.get(id);}
  if(route==='tasks')return {tasks:[...tasks.values()]};if(route==='projects')return {projects:[...projects.values()]};if(route==='reminders')return {reminders:[]};throw Error('unexpected '+route);
 };
 const engine=createEngine({dir,remote,cloud});try{
  await engine.run({action:'createProject',requestId:'project_create',name:'Sara',ambiente:'business'});
  docs.set('workspaces/felipe_dutra/pulso_client_profiles/sara',{...SARA,linkedProjectIds:['project_sara']});
  docs.set('workspaces/felipe_dutra/pulso_sessions/client_sara_business',{profileId:'sara'});
  for(const agentId of AGENTS){const t=await engine.run({action:'saveTask',requestId:'save_'+agentId,projectId:'project_sara',title:'planejar',agentId,profileId:'sara',contextId:'client_sara_business',status:'open',autoRun:false});const result=await engine.run({action:'dispatch',requestId:'dispatch_'+agentId,taskId:t.id,profileId:'sara'});const request=docs.get('workspaces/felipe_dutra/pulso_requests/'+result.requestId);assert.equal(request.profileId,'sara');const session=docs.get('workspaces/felipe_dutra/pulso_sessions/'+request.contextId);assert.equal(session.profileId,'sara');assert.equal(session.agentId,agentId);assert.equal(request.openclawSessionKey,'agent:'+agentId+':pulso:'+session.id);assert.equal(session.openclawSessionKey,request.openclawSessionKey);assert.equal(request.context.eixoTask.returnContextId,'client_sara_business');assert.equal(commits.at(-1).length,2);const before=commits.length;assert.deepEqual(await engine.run({action:'dispatch',requestId:'dispatch_'+agentId,taskId:t.id,profileId:'sara'}),result);assert.equal(commits.length,before);}
  assert.equal((await engine.run({action:'read'})).profileExecution,true);
  assert.ok(AGENTS.includes('administrativo'));
  const legacy=await engine.run({action:'saveTask',requestId:'legacy_lastro',projectId:'project_sara',title:'legado',agentId:'lastro',profileId:'sara',contextId:'client_sara_business',status:'open',autoRun:false});assert.equal(legacy.pulso.agentId,'financeiro');
 }finally{engine.db.close();}
});
