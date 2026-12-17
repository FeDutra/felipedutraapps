const test=require('node:test'),assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {createClientProfilesApi}=require('./client-profiles-api.cjs');
test('Despertar bootstrap is isolated, idempotent and preserves every legacy source',async()=>{
 const legacy={id:'despertar_offboard',profileId:'fe',label:'OFFBOARD'},docs=new Map([['workspaces/felipe_dutra/pulso_sessions/despertar_offboard',legacy]]);
 const ref=path=>({path,get:async()=>({exists:docs.has(path),data:()=>docs.get(path)}),set:async value=>docs.set(path,{...docs.get(path),...value})});
 const db={doc:ref,runTransaction:async fn=>fn({get:r=>r.get(),create:(r,d)=>{assert.ok(!docs.has(r.path));docs.set(r.path,d)},set:(r,d)=>docs.set(r.path,d),update:(r,d)=>docs.set(r.path,{...docs.get(r.path),...d})})};
 const api=createClientProfilesApi({db,verify:async()=>({uid:'owner',email:'felipemachadodutra@gmail.com',email_verified:true})});
 for(let n=0;n<2;n++){
  const req=Readable.from([JSON.stringify({action:'read'})]);req.method='POST';req.headers={authorization:'Bearer test'};
  const res={writeHead(status){assert.equal(status,200)},end(){}};await api.handle(req,res,'/api/pulso/client-profiles');
 }
 const p=await api.get('despertar');assert.deepEqual(p.ambienteIds,['business','studio']);assert.deepEqual(p.modelBindings,[]);assert.deepEqual(p.linkedContextIds,[]);
 assert.equal(p.contextIds.length,5);assert.equal(p.areaIds.length,4);assert.equal(p.areaSeeds,undefined);
 for(const id of p.contextIds){const s=docs.get('workspaces/felipe_dutra/pulso_sessions/'+id);assert.equal(s.profileId,'despertar');assert.equal(s.fallbackAllowed,false);assert.ok(s.ambienteIds.every(x=>p.ambienteIds.includes(x)));}
 for(const id of p.areaIds)assert.equal(docs.get('workspaces/felipe_dutra/pulso_areas/'+id).profileId,'despertar');
 assert.deepEqual(docs.get('workspaces/felipe_dutra/pulso_sessions/despertar_offboard'),legacy);
});
