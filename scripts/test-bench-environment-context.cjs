const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const box={exports:{}};
const code=require('/usr/lib/node_modules/openclaw/node_modules/esbuild').transformSync(fs.readFileSync('src/apps/pulso/lib/benchEnvironmentContext.ts','utf8'),{loader:'ts',format:'cjs'}).code;
vm.runInNewContext(code,{module:box,exports:box.exports});
const {createBenchEnvironmentContextResolver:create,benchEnvironmentOperationKey:key}=box.exports;
test('empty personal environment concurrent clicks adopt one canonical operation and node',async()=>{
 const resolver=create();let release,calls=0;const gate=new Promise(r=>release=r);
 const input={profileId:'nati',ambiente:'studio',existing:()=>undefined,ensure:async operation=>{calls++;assert.equal(operation,'bench-environment-v1:nati:studio');await gate;return {contextId:'personal_nati_environment_studio'};}};
 const first=resolver.resolve(input),second=resolver.resolve(input);assert.equal(first,second);release();assert.equal((await first).contextId,(await second).contextId);assert.equal(calls,1);
});
test('existing canonical context is reused without preparation',async()=>{
 let calls=0;const existing={contextId:'personal_nati_existing'};
 const r=await create().resolve({profileId:'nati',ambiente:'self',existing:()=>existing,ensure:async()=>{calls++;return {};}});
 assert.equal(r,existing);assert.equal(calls,0);
});
test('uncertain response retries the same server operation identity instead of allocating a new session',async()=>{
 const resolver=create(),operations=[];let serverRecord;
 const input={profileId:'nati',ambiente:'business',existing:()=>undefined,ensure:async operation=>{operations.push(operation);if(!serverRecord){serverRecord={contextId:'personal_nati_environment_business'};throw Error('network response lost after commit');}return serverRecord;}};
 await assert.rejects(resolver.resolve(input),/response lost/);assert.equal(await resolver.resolve(input),serverRecord);assert.equal(operations.length,2);assert.equal(operations[0],operations[1]);
});
test('different people and environments never share preparation state',async()=>{
 const resolver=create(),ids=[];
 for(const [profileId,ambiente] of [['nati','home'],['nati','out'],['fe','home']])await resolver.resolve({profileId,ambiente,existing:()=>undefined,ensure:async operation=>{ids.push(operation);return operation;}});
 assert.equal(new Set(ids).size,3);assert.throws(()=>key('nati','principal'),/ambiente válido/);
});
