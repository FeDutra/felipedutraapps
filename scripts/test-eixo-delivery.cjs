const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
function load(file){const mod={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(id=>load(path.resolve(path.dirname(file),id+'.ts')),mod,mod.exports);return mod.exports;}
const root=path.resolve(__dirname,'../src/apps/pulso/lib');
const {eixoDestinations,presenceDestinations}=load(root+'/presenceResult.ts');
const {resolveEixoDelivery}=load(root+'/eixoDelivery.ts');
const p='3d793387-0793-8b60-a082-fae4d82b8b72',t='f2cf4791-49fb-8c3c-8889-1c8f63244d1b';
const tag=`<pulso-eixo project-id="${p}" task-id="${t}" />`;
const data={projects:[{id:p,pulso:{ambiente:'business'}}],tasks:[{id:t,project_id:p,pulso:{contextId:'trabalho_sara-perondi',ambiente:'business'}}]};
test('task identity survives shared chat and Presence parsing',()=>{assert.deepEqual(eixoDestinations(tag),[{projectId:p,taskId:t}]);assert.equal(presenceDestinations(tag)[0].taskId,t);});
test('multiple objects in one project remain distinct; duplicate deliveries collapse',()=>assert.equal(eixoDestinations(tag+tag+`<pulso-eixo project-id="${p}" />`).length,2));
test('legacy project link stays a project, never guesses its task',()=>assert.deepEqual(eixoDestinations(`<pulso-eixo project-id="${p}" />`),[{projectId:p}]));
test('canonical context overrides source conversation',()=>{const r=resolveEixoDelivery(data,{projectId:p,taskId:t});assert.equal(r.contextId,'trabalho_sara-perondi');assert.equal(r.task.id,t);});
test('missing or mismatched task never falls back to project',()=>{assert.throws(()=>resolveEixoDelivery(data,{projectId:p,taskId:'missing'}));assert.throws(()=>resolveEixoDelivery(data,{projectId:'wrong',taskId:t}));});
test('missing project never opens central',()=>assert.throws(()=>resolveEixoDelivery(data,{projectId:'missing'})));
test('task protocol is consumed without losing surrounding prose',()=>{const {EIXO_DESTINATION_PATTERN}=load(root+'/presenceResult.ts');assert.equal(('Antes '+tag+' Depois').replace(EIXO_DESTINATION_PATTERN,''),'Antes  Depois');});
