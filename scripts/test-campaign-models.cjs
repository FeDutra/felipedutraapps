const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const source=fs.readFileSync(path.join(__dirname,'../src/apps/pulso/lib/campaignModels.ts'),'utf8');
const built=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(built.diagnostics.length,0);
const exportsObject={};
vm.runInNewContext(built.outputText,{exports:exportsObject,structuredClone});
const {createCampaignPlan,campaignModel,campaignModelCatalog}=exportsObject;
const base={ownerId:'test-owner',businessId:'test-business',campaignId:'test-campaign',title:'ensaio isolado',modelId:'paid_immersion'};
const ref=(offerId,productId='main-product')=>({ownerId:base.ownerId,businessId:base.businessId,source:'fixture',productId,offerId,revision:'r1'});
test('paid immersion requires two economic roles, not paid traffic or a fixed two-day duration',()=>{
 const p=createCampaignPlan(base);
 assert.equal(p.unresolvedOffers.join(','),'entry,main');
 assert.equal(p.budget,null);assert.equal(p.replayPolicy,null);
 assert.ok(p.phases.some(p=>p.key==='tickets'));assert.ok(p.phases.some(p=>p.key==='experience'));
 assert.ok(p.phases.every(p=>p.startsAt===null&&p.endsAt===null));
});
test('meteoric separates invitation, revelation, sale and closure without inheriting historical hours',()=>{
 const p=createCampaignPlan({...base,modelId:'meteoric'});
 assert.equal(p.phases.map(p=>p.key).join(','),'preparation,invitations,reveal,sales,closing,delivery');
 assert.equal(p.unresolvedOffers.join(','),'main');
 assert.ok(p.phases.flatMap(p=>p.actions).every(a=>a.plannedAt===null&&a.actualAt===null));
});
test('references are explicit and cannot cross owner/business boundaries',()=>{
 assert.throws(()=>createCampaignPlan({...base,ownerId:''}));
 assert.throws(()=>createCampaignPlan({...base,offers:{main:{...ref('m'),businessId:'other'}}}));
 assert.throws(()=>createCampaignPlan({...base,offers:{main:{...ref('m'),ownerId:'other'}}}));
 assert.throws(()=>createCampaignPlan({...base,offers:{main:{...ref('m'),revision:''}}}));
});
test('ticket and main sale cannot silently share the same provider offer',()=>{
 assert.throws(()=>createCampaignPlan({...base,offers:{entry:ref('same'),main:ref('same')}}));
 const p=createCampaignPlan({...base,offers:{entry:ref('ticket','event'),main:ref('main')}});
 assert.equal(p.unresolvedOffers.length,0);assert.notEqual(p.offers.entry.productId,p.offers.main.productId);
 assert.equal(p.execution,'not-dispatched');
});
test('replay uses stable namespaced IDs; other campaigns and owners do not collide',()=>{
 const ids=p=>p.phases.flatMap(p=>[p.id,...p.actions.map(a=>a.id)]);
 const a=ids(createCampaignPlan(base)),b=ids(createCampaignPlan(base));assert.equal(JSON.stringify(a),JSON.stringify(b));
 assert.equal(new Set(a).size,a.length);
 const other=ids(createCampaignPlan({...base,campaignId:'other'}));assert.ok(other.every(id=>!a.includes(id)));
 const owner=ids(createCampaignPlan({...base,ownerId:'other'}));assert.ok(owner.every(id=>!a.includes(id)));
});
test('editing a snapshot does not mutate the model, references or another campaign',()=>{
 const r=ref('main'),p=createCampaignPlan({...base,offers:{main:r}});p.offers.main.offerId='changed';
 p.phases[0].actions[0].title='changed';p.parameters.push('changed');
 assert.equal(r.offerId,'main');assert.notEqual(campaignModel('paid_immersion').phases[0].actions[0].title,'changed');
 assert.ok(!createCampaignPlan(base).parameters.includes('changed'));
});
test('models carry no client copy, historical money/dates, recipients, provider bindings or schedule receipts',()=>{
 const catalog=JSON.stringify(campaignModelCatalog());
 assert.doesNotMatch(catalog,/Sara|Célia|Liz|Renata|hotm\.art|notion\.com|R\$|202[0-9]-\d\d-\d\d/);
 for(const model of campaignModelCatalog()){
  const p=createCampaignPlan({...base,modelId:model.id});
  assert.ok(p.phases.flatMap(p=>p.actions).every(a=>a.assignee===null&&a.channel===null&&a.audience===null&&a.providerBindings.length===0&&a.executionReceipt===null));
 }
});
test('unknown and prototype-property template IDs are rejected',()=>{
 assert.throws(()=>campaignModel('unknown'));assert.throws(()=>campaignModel('__proto__'));
});
