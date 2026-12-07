const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild');
function load(file){const code=esbuild.buildSync({entryPoints:[path.resolve(file)],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;const module={exports:{}};new Function('require','module','exports',code)(require,module,module.exports);return module.exports;}
const {sanitizeForFirestore}=load('src/apps/pulso/lib/firestorePayload.ts');const {clientProfileContext,OWNER_PROFILE}=load('src/apps/pulso/lib/clientProfiles.ts');
function noUndefined(value){if(value===undefined)throw Error('undefined');if(value&&typeof value==='object')Object.values(value).forEach(noUndefined);}
for(const [name,profile]of [['owner no DNA',OWNER_PROFILE],['client no DNA',{...OWNER_PROFILE,id:'sara',kind:'client'}],['client with DNA',{...OWNER_PROFILE,id:'sara',kind:'client',businessDna:{schemaVersion:1,profileId:'sara',answers:{'identity.brandName':{value:'Marca',status:'confirmed',sourceRefs:[]}},reviewedBlocks:[]}}]]){
 test(name+' final request can serialize after profile injection',()=>{const payload=sanitizeForFirestore({requestType:'session_model_switch',clientProfile:clientProfileContext(profile)});noUndefined(payload);assert.equal(payload.clientProfile.id,profile.id);if(profile.businessDna)assert.equal(JSON.stringify(payload.clientProfile.businessDna),JSON.stringify(profile.businessDna));else assert.equal(Object.hasOwn(payload.clientProfile,'businessDna'),false);});
}
test('optional object fields removed without dropping valid false/null/zero',()=>{const r=sanitizeForFirestore({omit:undefined,nested:{no:undefined,yes:false},n:null,zero:0});assert.equal(JSON.stringify(r),'{"nested":{"yes":false},"n":null,"zero":0}');});
test('array holes/undefined do not become fabricated null',()=>assert.throws(()=>sanitizeForFirestore({items:['a',undefined,'b']}),/indefinido/));
test('SDK sentinel identity preserved',()=>{class Sentinel{}const x=new Sentinel;assert.equal(sanitizeForFirestore(x),x);});
