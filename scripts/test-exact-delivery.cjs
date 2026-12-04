const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
function load(file){const mod={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(id=>load(path.resolve(path.dirname(file),id+'.ts')),mod,mod.exports);return mod.exports;}
const root=path.resolve(__dirname,'../src/apps/pulso/lib');
const {eixoDestinations,presenceDestinations}=load(root+'/presenceResult.ts');
const {resolveEixoDelivery}=load(root+'/eixoDelivery.ts');
const {humanMessageText}=load(root+'/conversationText.ts');
const p='3d793387-0793-8b60-a082-fae4d82b8b72',t='f2cf4791-49fb-8c3c-8889-1c8f63244d1b';
const tag=`<pulso-eixo project-id="${p}" task-id="${t}" />`;
const data={projects:[{id:p,pulso:{ambiente:'business'}}],tasks:[{id:t,project_id:p,pulso:{contextId:'trabalho_sara-perondi',ambiente:'business'}}]};
test('task identity survives shared chat and Presence parsing',()=>{assert.deepEqual(eixoDestinations(tag),[{projectId:p,taskId:t}]);assert.equal(presenceDestinations(tag)[0].taskId,t);});
test('multiple objects in one project remain distinct; duplicate deliveries collapse',()=>assert.equal(eixoDestinations(tag+tag+`<pulso-eixo project-id="${p}" />`).length,2));
test('legacy project link stays a project, never guesses its task',()=>assert.deepEqual(eixoDestinations(`<pulso-eixo project-id="${p}" />`),[{projectId:p}]));
test('canonical context overrides source conversation',()=>{const r=resolveEixoDelivery(data,{projectId:p,taskId:t});assert.equal(r.contextId,'trabalho_sara-perondi');assert.equal(r.task.id,t);});
test('missing or mismatched task never falls back to project',()=>{assert.throws(()=>resolveEixoDelivery(data,{projectId:p,taskId:'missing'}));assert.throws(()=>resolveEixoDelivery(data,{projectId:'wrong',taskId:t}));});
test('missing project never opens central',()=>assert.throws(()=>resolveEixoDelivery(data,{projectId:'missing'})));
test('copy and audio strip task destination; source ID never replaces visible label',()=>{assert.equal(humanMessageText('entrega '+tag),'entrega');assert.equal(humanMessageText('<pulso-nav bench="forma" source-id="guayi-bazar-natal-folheto-v01" title="abrir folheto" />'),'abrir folheto');});
test('every bench rejects an unaddressed delivery; supported exact consumers are explicit',()=>{const {PRESENCE_BENCHES,deliveryDestinationError}=load(root+'/presenceResult.ts');for(const bench of PRESENCE_BENCHES){assert.ok(deliveryDestinationError({type:'bench',bench,label:'entrega'}));assert.equal(!!deliveryDestinationError({type:'bench',bench,sourceId:'an-object',label:'entrega'}),!['forma','lastro'].includes(bench));}});
test('LASTRO preserves a cross-device finance reference instead of degrading to the bench',()=>{const [target]=presenceDestinations('<pulso-nav bench="lastro" source-id="lastro:self:0123456789abcdef" title="resultado SELF" />');assert.equal(target.bench,'lastro');assert.equal(target.sourceId,'lastro:self:0123456789abcdef');});
