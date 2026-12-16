const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild');
const moduleBox={exports:{}};
vm.runInNewContext(esbuild.transformSync(fs.readFileSync('src/apps/pulso/lib/sessionSubscriptionLifetime.ts','utf8'),{loader:'ts',format:'cjs'}).code,{module:moduleBox,exports:moduleBox.exports});
const {createSessionSubscriptionLifetime:create}=moduleBox.exports;
test('switching environments before asynchronous hydration finishes never retains the old subscription',async()=>{
 const old=create();let resolve,started=0,stopped=0;
 const preparation=new Promise(r=>resolve=r);
 const task=(async()=>{await preparation;if(!old.isActive())return;started++;old.attach(()=>stopped++);})();
 old.close();resolve();await task;assert.equal(started,0);assert.equal(stopped,0);
});
test('a late subscription is disposed immediately and the current environment remains live',()=>{
 const old=create(),current=create();let oldStops=0,currentStops=0;
 old.close();old.attach(()=>oldStops++);current.attach(()=>currentStops++);
 assert.equal(oldStops,1);assert.equal(current.isActive(),true);assert.equal(currentStops,0);
 current.close();current.close();assert.equal(currentStops,1);
});
