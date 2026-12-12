import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePresenceKnowledge} from '../PresenceKnowledgeHydration';
import {snapshotWorkspace,securityScope} from '../LiveWorkspaceContext';
const scope={ownerId:'fe',profileId:'fe'};
const native={securityScope:securityScope(scope),surface:snapshotWorkspace(scope,[],null)};
test('slow remote knowledge never blocks microphone with safe native context',async()=>{
 let resolve!:(data:unknown)=>void;let applied:unknown;
 const pending=new Promise<unknown>(r=>{resolve=r;});
 const hydration=preparePresenceKnowledge({context:native,load:()=>pending,isCurrent:()=>true,apply:data=>{applied=data;}});
 assert.equal(hydration.beforeMicrophone,undefined);assert.equal(applied,undefined);
 resolve({known:'fact'});await hydration.completion;assert.deepEqual(applied,{known:'fact'});
});
test('remote failure preserves scoped native conversation; legacy readiness rejects',async()=>{
 let unavailable=0;
 const current=preparePresenceKnowledge({context:native,load:async()=>{throw Error('offline');},isCurrent:()=>true,apply:()=>assert.fail(),unavailable:()=>{unavailable++;}});
 await current.completion;assert.equal(unavailable,1);assert.equal(current.beforeMicrophone,undefined);
 const legacy=preparePresenceKnowledge({context:undefined,load:async()=>{throw Error('offline');},isCurrent:()=>true,apply:()=>assert.fail()});
 assert.ok(legacy.beforeMicrophone);await assert.rejects(legacy.beforeMicrophone(),/presence_context_unavailable/);
});
test('knowledge received after identity/client/connection change is discarded',async()=>{
 let resolve!:(data:unknown)=>void;let current=true;
 const pending=new Promise<unknown>(r=>{resolve=r;});
 const hydration=preparePresenceKnowledge({context:native,load:()=>pending,isCurrent:()=>current,apply:()=>assert.fail('stale knowledge applied')});
 current=false;resolve({from:'previous identity'});await hydration.completion;
});
