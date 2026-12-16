const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const box={exports:{}};const code=require('/usr/lib/node_modules/openclaw/node_modules/esbuild').transformSync(fs.readFileSync('src/apps/pulso/lib/personalVerboArca.ts','utf8'),{loader:'ts',format:'cjs'}).code;
vm.runInNewContext(code,{module:box,exports:box.exports,crypto,TextEncoder,setTimeout,clearTimeout,setInterval,clearInterval});
const {connectPersonalVerboArca:connect}=box.exports;
const book=stamp=>({schema:1,stamp,folders:[],projects:[]});
function options(extra={}){const records=new Map(),listeners=new Map();return {owner:'uid-nati',actorId:'uid-fe',context:'nati_context',scope:'scope',local:book('base'),remote:book('base'),request:async()=>{throw Error('unexpected request');},reconcile:(local,remote)=>remote||local,normalize:async b=>b,onRemote(){},onStatus(){},storage:{getItem:k=>records.get(k)||null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)},events:{addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)},isVisible:()=>true,pollMs:100000,debounceMs:100000,...extra};}
const tick=()=>new Promise(r=>setImmediate(r));
test('a lost save response survives reconnection and reuses the same request without writing twice',async()=>{
 let writes=0,first=true;const requests=[],ledger=new Map();
 const opts=options({local:book('local'),remote:null,reconcile:l=>l,request:async input=>{requests.push(input);if(!ledger.has(input.requestId)){writes++;ledger.set(input.requestId,{owner:'uid-nati',contextId:'nati_context',stamp:input.book.stamp});}if(first){first=false;throw Object.assign(Error('response lost'),{status:502});}return ledger.get(input.requestId);}});
 const one=await connect(opts);await one.flush();one.dispose();
 const two=await connect({...opts,remote:book('local')});try{await two.flush();assert.equal(writes,1);assert.equal(requests.length,2);assert.equal(requests[0].requestId,requests[1].requestId);assert.equal(JSON.stringify(requests[0]),JSON.stringify(requests[1]));}finally{two.dispose();}
});
test('a delayed poll cannot overwrite edits started after the read',async()=>{
 let release;const applied=[];const c=await connect(options({request:()=>new Promise(r=>release=r),onRemote:b=>applied.push(b)}));
 try{const reading=c.refresh();c.push(book('editing'));release({owner:'uid-nati',contextId:'nati_context',book:book('remote-new')});await reading;assert.equal(applied.length,0);}finally{c.dispose();}
});
test('remote concurrent changes stop writes and preserve the local book',async()=>{
 const applied=[],status=[];let writes=0;const local=book('editing');
 const c=await connect(options({request:async input=>{if(input.action==='saveBook'){writes++;throw Error('must not write');}return {owner:'uid-nati',contextId:'nati_context',book:book('remote-new')};},onRemote:b=>applied.push(b),onStatus:s=>status.push(s)}));
 try{c.push(local);await c.refresh();await c.flush();assert.equal(writes,0);assert.equal(applied.length,0);assert.ok(status.some(s=>s.includes('conflito')));assert.equal(local.stamp,'editing');}finally{c.dispose();}
});
test('edits made during a save are written afterward against the confirmed stamp',async()=>{
 let release,started;const waiting=new Promise(r=>started=r),inputs=[];
 const c=await connect(options({request:async input=>{inputs.push(input);if(inputs.length===1){started();return new Promise(r=>release=r);}return {owner:'uid-nati',contextId:'nati_context',stamp:input.book.stamp};}}));
 try{c.push(book('first'));const first=c.flush();await waiting;c.push(book('second'));release({owner:'uid-nati',contextId:'nati_context',stamp:'first'});await first;await c.flush();assert.equal(inputs.length,2);assert.equal(inputs[1].expectedStamp,'first');assert.equal(inputs[1].book.stamp,'second');}finally{c.dispose();}
});
test('dispose removes listeners and ignores late read responses',async()=>{
 const applied=[],status=[];let release;const opts=options({request:()=>new Promise(r=>release=r),onRemote:b=>applied.push(b),onStatus:s=>status.push(s)});let active=0;opts.events={addEventListener(){active++;},removeEventListener(){active--;}};
 const c=await connect(opts),reading=c.refresh();c.dispose();const count=status.length;release({owner:'uid-nati',contextId:'nati_context',book:book('late')});await reading;await tick();assert.equal(active,0);assert.equal(applied.length,0);assert.equal(status.length,count);
});
