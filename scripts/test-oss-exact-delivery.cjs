'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');

const root=path.resolve(__dirname,'..');
function loadTypeScript(file){
 const module={exports:{}};
 const source=fs.readFileSync(file,'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',compiled)(require,module,module.exports);
 return module.exports;
}
const delivery=loadTypeScript(path.join(root,'src/apps/pulso/lib/exactDelivery.ts'));
const autoclip={kind:'autoclip',bench:'ritmo',contextId:'pulso_business',projectId:'ace00001-0000-4000-8000-000000000001',objectId:'autoclip-object-01',revision:2};
const corvo={kind:'corvo',bench:'prumo',contextId:'pulso_business',objectId:'sim-0123456789abcdef0123456789abcdef',revision:1};

test('AutoClip e Corvo preservam identidade e revisão ao passar pela MESA',()=>{
 for(const target of [autoclip,corvo]){
  assert.equal(delivery.exactDeliveryTargetError(target),null);
  assert.deepEqual(delivery.parseExactDeliveryArtifact(delivery.exactDeliveryArtifact(target)),target);
 }
 assert.equal(delivery.parseExactDeliveryArtifact('<pulso-corvo context-id="pulso_business" object-id="sim-0123456789abcdef0123456789abcdef" revision="0" />'),null);
});

test('o evento comum entrega os dois objetos sem navegar para central genérica',()=>{
 const events=[];
 const previousWindow=global.window,previousCustomEvent=global.CustomEvent;
 global.CustomEvent=previousCustomEvent||class CustomEvent{constructor(type,init){this.type=type;this.detail=init.detail;}};
 global.window={dispatchEvent:event=>{events.push(event);return true;}};
 try{delivery.openExactDelivery(autoclip);delivery.openExactDelivery(corvo);}
 finally{global.window=previousWindow;global.CustomEvent=previousCustomEvent;}
 assert.deepEqual(events.map(event=>[event.type,event.detail]),[['pulso:open-exact-delivery',autoclip],['pulso:open-exact-delivery',corvo]]);
});

test('as duas MESAS e bancadas expõem ida e volta no mesmo contrato',()=>{
 const files={
  auto:fs.readFileSync(path.join(root,'src/apps/pulso/components/AutoClipPanel.tsx'),'utf8'),
  corvo:fs.readFileSync(path.join(root,'src/apps/pulso/components/CorvoResult.tsx'),'utf8'),
  prumo:['PrumoWorkspace.tsx','PrumoEnginesWorkspace.tsx'].map(name=>fs.readFileSync(path.join(root,'src/apps/pulso/components',name),'utf8')).join('\n'),
  ritmo:fs.readFileSync(path.join(root,'src/apps/pulso/components/RitmoWorkspace.tsx'),'utf8'),
  mesa:fs.readFileSync(path.join(root,'src/apps/pulso/components/MesaPanel.tsx'),'utf8'),
  live:fs.readFileSync(path.join(root,'src/apps/pulso/pages/LivePage.tsx'),'utf8'),
 };
 assert.match(files.auto,/VER NA MESA/);assert.match(files.auto,/ABRIR NO RITMO/);
 assert.match(files.corvo,/ABRIR NA PRUMO/);assert.match(files.prumo,/VER NA MESA/);
 assert.match(files.ritmo,/requestedAutoClip/);assert.match(files.prumo,/requestedCorvo/);
 assert.match(files.mesa,/parseExactDeliveryArtifact/);
 assert.match(files.live,/pulso:open-exact-delivery/);
 assert.match(files.live,/nenhum destino genérico foi aberto/);
});

test('a leitura Corvo exige dona, contexto, objeto e revisão',()=>{
 const api=fs.readFileSync(path.join(root,'scripts/corvo-api.cjs'),'utf8');
 assert.ok(api.indexOf("await common.verifyOwner(req,'corvo-api')")<api.indexOf("pathname==='/api/miniapps/corvo/object'"));
 assert.match(api,/searchParams\.get\('contextId'\)/);
 assert.match(api,/searchParams\.get\('objectId'\)/);
 assert.match(api,/searchParams\.get\('revision'\)/);
 assert.match(api,/object_scope_mismatch/);
 assert.match(api,/revision_conflict/);
});

test('logs de reunião guardam somente identidade e contagem',()=>{
 for(const name of ['LivePage.tsx','LivePageTest.tsx']){
  const source=fs.readFileSync(path.join(root,'src/apps/pulso/pages',name),'utf8');
  assert.doesNotMatch(source,/Transcrição[^\n]*,\s*data\s*\)/);
 }
});

test('ChatbotX compartilha entrega exata sem perder contexto ou revisão hash',()=>{
 const target={kind:'chatbotx',bench:'vinculo',contextId:'pulso_business',objectId:'123456789',revision:'a'.repeat(64)};
 assert.deepEqual(delivery.parseExactDeliveryArtifact(delivery.exactDeliveryArtifact(target)),target);
 assert.equal(delivery.exactDeliveryTargetError({...target,revision:'1'}),'referência ChatbotX inválida');
 assert.equal(delivery.exactDeliveryTargetError({...target,bench:'prumo'}),'referência ChatbotX inválida');
});

 test('CUIDADO mantém contexto, objeto e revisão na conversa/MESA/bancada',()=>{const target={kind:'self-care',bench:'cuidado',contextId:'pulso_self',objectId:'water-object-01',revision:3};assert.deepEqual(delivery.parseExactDeliveryArtifact(delivery.exactDeliveryArtifact(target)),target);assert.equal(delivery.exactDeliveryTargetError({...target,revision:0}),'referência de cuidado inválida');assert.equal(delivery.parseExactDeliveryArtifact('<pulso-care context-id="pulso_self" object-id="missing" revision="0" />'),null);});

test('CUIDADO links HTTP abrem apenas a referência exata na origem aprovada',()=>{const {parseSelfCareDeliveryRoute,selfCareDeliveryUrl}=loadTypeScript(path.join(root,'src/apps/pulso/lib/selfCareDeliveryRoute.ts'));const target={kind:'self-care',bench:'cuidado',contextId:'pulso_self',objectId:'demo-water',revision:3};for(const view of ['mesa','bench']){const url=selfCareDeliveryUrl(target,'https://srv1499601.tailb70e29.ts.net:44989',view);assert.deepEqual(parseSelfCareDeliveryRoute(url),{target,view});assert.equal(parseSelfCareDeliveryRoute(url.replace('client=fe','client=nati')),null);assert.equal(parseSelfCareDeliveryRoute(url.replace('care-revision=3','care-revision=0')),null);}assert.equal(parseSelfCareDeliveryRoute('https://example.com/pulso/live/?client=fe&ambiente=self&bench=cuidado&context=pulso_self&care-object=demo-water&care-revision=3&care-view=mesa'),null);assert.throws(()=>selfCareDeliveryUrl(target,'https://example.com','mesa'),/inválido/);});

test('CUIDADO atualiza só a revisão da URL após SAVE próprio do mesmo objeto',()=>{const {selfCareUrlAfterOwnSave,selfCareDeliveryUrl}=loadTypeScript(path.join(root,'src/apps/pulso/lib/selfCareDeliveryRoute.ts')),target={kind:'self-care',bench:'cuidado',contextId:'pulso_self',objectId:'demo-water',revision:3},url=selfCareDeliveryUrl(target,'https://srv1499601.tailb70e29.ts.net:44989','mesa'),receipt={action:'save',profileId:'fe',contextId:'pulso_self',objectId:'demo-water',revision:4};const next=selfCareUrlAfterOwnSave(url,receipt);assert.equal(new URL(next).searchParams.get('care-revision'),'4');assert.equal(new URL(url).searchParams.get('care-revision'),'3');const before=new URL(url),after=new URL(next);before.searchParams.delete('care-revision');after.searchParams.delete('care-revision');assert.equal(after.href,before.href);for(const patch of [{action:'read'},{action:'external-event'},{profileId:'nati'},{contextId:'other'},{objectId:'other'},{revision:3},{revision:0}])assert.equal(selfCareUrlAfterOwnSave(url,{...receipt,...patch}),null);assert.equal(selfCareUrlAfterOwnSave(url.replace('srv1499601.tailb70e29.ts.net:44989','example.com'),receipt),null);});
