import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshotWorkspace,captureWorkspaceTarget,validateWorkspaceTarget,securityScope,referenceData,canContinueConversation,hasReadyNativeWorkspace,type WorkspaceSurface} from '../LiveWorkspaceContext';
import {PresenceConversationLane} from '../PresenceConversationLane';
const scope={ownerId:'fe',profileId:'fe'};
const surface=(id:string,projectId:string):WorkspaceSurface=>({id,kind:'bench',app:id==='bench'?'verbo':'forma',contextId:'campaign',ambiente:'studio',visible:true,projectId,objectId:projectId+'-title',revision:'r1',title:projectId,draft:'texto de '+projectId,observedAt:10,capabilities:{state:true,text:true,pixels:false,write:false}});
test('same screen keeps distinct project objects and immutable original snapshot',()=>{
 const a=surface('bench','a'),b=surface('companion','b');const snapshot=snapshotWorkspace(scope,[a,b],'companion');
 a.draft='later';assert.equal(snapshot.surfaces[0].draft,'texto de a');assert.equal(captureWorkspaceTarget(snapshot)?.projectId,'b');assert.equal(snapshot.surfaces[0].capabilities.pixels,false);
});
test('writing target rejects switched object, revision, pending draft and another identity',()=>{
 const a=surface('bench','a'),first=snapshotWorkspace(scope,[a],'bench'),target=captureWorkspaceTarget(first)!;
 assert.ok(validateWorkspaceTarget(first,target));
 for(const changed of [{...a,revision:'r2'},{...a,objectId:'other'},{...a,projectId:'other'},{...a,dirty:true}])assert.equal(validateWorkspaceTarget(snapshotWorkspace(scope,[changed],'bench'),target),false);
 assert.equal(validateWorkspaceTarget(snapshotWorkspace({...scope,profileId:'client'},[a],'bench'),target),false);
 assert.equal(captureWorkspaceTarget(snapshotWorkspace(scope,[{...a,objectId:undefined}],'bench')),null);
});
test('relations only explicit and relevant; source internals never forwarded',()=>{
 const s=snapshotWorkspace(scope,[surface('bench','a')],'bench',[{workId:'explicit',sources:[{app:'verbo',projectId:'a'},{app:'forma',projectId:'b'}]},{workId:'elsewhere',sources:[{app:'verbo',projectId:'z'}]}]);
 assert.equal(s.relations.length,1);assert.deepEqual(referenceData({title:'x',cookie:'secret',operation:{command:'foo'},draft:'raw'}),{title:'x'});
});
test('scope changes never continue; same scoped identity may navigate, legacy stays pinned',()=>{
 assert.ok(canContinueConversation({contextId:'a',securityScope:'fe'},{contextId:'b',securityScope:'fe'}));
 assert.equal(canContinueConversation({contextId:'a',securityScope:'fe'},{contextId:'a',securityScope:'client'}),false);
 assert.equal(canContinueConversation({contextId:'a'},{contextId:'b'}),false);
});
test('native snapshot reaches warmed provider lane without execute or deep reader',()=>{
 const sent:object[]=[],errors:string[]=[];let executions=0;
 const first=snapshotWorkspace(scope,[surface('bench','a'),surface('companion','b')],'companion');
 const lane=new PresenceConversationLane({context:{contextId:'chat',securityScope:securityScope(scope),surface:first},send:m=>sent.push(m),play:()=>{},interrupt:()=>{},record:()=>{},execute:async()=>{executions++;},error:e=>errors.push(e)});
 const second=snapshotWorkspace(scope,[surface('bench','a'),{...surface('companion','b'),revision:'r2',draft:'novo titulo'}],'companion',[],2);
 lane.updateContext({contextId:'chat',securityScope:securityScope(scope),surface:second});
 assert.equal(sent.length,1);assert.match(JSON.stringify(sent[0]),/novo titulo/);assert.match(JSON.stringify(sent[0]),/companion/);assert.equal(executions,0);assert.deepEqual(errors,[]);
 lane.updateContext({contextId:'another-chat',securityScope:securityScope(scope),surface:second});assert.equal(errors.length,0);
 lane.updateContext({contextId:'another-chat',securityScope:'other',surface:second});assert.equal(errors.length,1);lane.stop();
});
test('in-flight work retains original object and conversation after navigation',async()=>{
 let captured:any;const first=snapshotWorkspace(scope,[surface('bench','a')],'bench');
 const lane=new PresenceConversationLane({context:{contextId:'a',securityScope:securityScope(scope),surface:first},send:()=>{},play:()=>{},interrupt:()=>{},record:()=>{},execute:async turn=>{captured=turn;return {requestId:'work'};},error:()=>{}});
 lane.handle({serverContent:{inputTranscription:{text:'mude este título'}}});
 lane.updateContext({contextId:'b',securityScope:securityScope(scope),surface:snapshotWorkspace(scope,[surface('bench','b')],'bench')});
 lane.handle({toolCall:{functionCalls:[{id:'call',name:'executar_trabalho'}]}});
 await new Promise(resolve=>setTimeout(resolve,1));
 assert.equal(captured.context.contextId,'a');assert.equal(captured.context.surface.surfaces[0].projectId,'a');lane.stop();
});

test('cold entry uses native identity only when complete and consistent',()=>{
 const surface=snapshotWorkspace(scope,[surfaceForCold()],'bench');
 assert.ok(hasReadyNativeWorkspace({securityScope:securityScope(scope),surface}));
 assert.equal(hasReadyNativeWorkspace({securityScope:'previous-user',surface}),false);
 assert.equal(hasReadyNativeWorkspace({securityScope:securityScope(scope),surface:{...surface,scope:{...scope,ownerId:''}}}),false);
 assert.equal(hasReadyNativeWorkspace({securityScope:securityScope(scope),surface:null}),false);
});
function surfaceForCold(){return surface('bench','a');}

test('context deltas do not resend unchanged conversation history or knowledge',()=>{
 const messages:object[]=[];
 const base={contextId:'chat',securityScope:securityScope(scope),surface:snapshotWorkspace(scope,[surface('bench','a')],'bench'),workingContext:'expensive memory',recent:[{role:'user',text:'history'}],knowledge:{facts:'private'}};
 const lane=new PresenceConversationLane({context:base,send:m=>messages.push(m),play:()=>{},interrupt:()=>{},record:()=>{},execute:async()=>{},error:()=>{}});
 lane.updateContext({...base,surface:snapshotWorkspace(scope,[{...surface('bench','a'),draft:'new text'}],'bench',[],2)});
 const payload=JSON.stringify(messages[0]);assert.match(payload,/new text/);assert.doesNotMatch(payload,/expensive memory|history|private/);assert.match(payload,/turnComplete\":false/);lane.stop();
});
