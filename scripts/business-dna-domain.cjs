const schema=require('../src/apps/pulso/lib/business-dna.schema.json');
const fields=new Set(schema.blocks.flatMap(b=>b.fields.map(f=>f.id))),blocks=new Set(schema.blocks.map(b=>b.id));
const mappings={'identity.brandName':'businessName','identity.history':'business','identity.goals':'objective','positioning.brandLanguage':'voice','operations.existingRoles':'people'};
function legacyDna(profile){
 if(profile.businessDna)return profile.businessDna;
 const answers={};for(const [key,legacy] of Object.entries(mappings)){const value=legacy==='businessName'?profile.businessName:profile.setup?.[legacy];if(value)answers[key]={value,status:'imported',sourceRefs:[],origin:'profile-setup'};}
 return {schemaVersion:1,profileId:profile.id,answers,reviewedBlocks:[]};
}
function validateDna(input,profile){
 if(!input||input.schemaVersion!==1||input.profileId!==profile.id)throw Error('documentação de outro negócio ou versão inválida');
 if(!input.answers||typeof input.answers!=='object'||Array.isArray(input.answers))throw Error('respostas inválidas');
 const knownSources=new Set(profile.sources.map(s=>s.url));const answers={};
 for(const [key,a] of Object.entries(input.answers)){
  if(!fields.has(key)||!a||typeof a.value!=='string'||a.value.length>6000||!['imported','informed','confirmed'].includes(a.status))throw Error('resposta de negócio inválida');
  if(!Array.isArray(a.sourceRefs)||a.sourceRefs.length>8||a.sourceRefs.some(s=>!knownSources.has(s)))throw Error('fonte não vinculada a este negócio');
  if(a.value.trim())answers[key]={value:a.value,status:a.status,sourceRefs:[...new Set(a.sourceRefs)],origin:a.origin==='profile-setup'?'profile-setup':'manual'};
 }
 if(!Array.isArray(input.reviewedBlocks)||input.reviewedBlocks.some(b=>!blocks.has(b)))throw Error('bloco de revisão inválido');
 return {schemaVersion:1,profileId:profile.id,answers,reviewedBlocks:[...new Set(input.reviewedBlocks)]};
}
function projectLegacySetup(profile,dna){
 const setup={...profile.setup};for(const [key,legacy] of Object.entries(mappings)){if(legacy!=='businessName')setup[legacy]=dna.answers[key]?.value||'';}
 return setup;
}
function reconcileLegacyPatch(profile,patch){
 const dna=structuredClone(profile.businessDna);for(const [key,legacy] of Object.entries(mappings)){const value=legacy==='businessName'?patch.businessName:patch.setup[legacy];if(value!==(dna.answers[key]?.value||'')){if(value)dna.answers[key]={value,status:'informed',sourceRefs:[],origin:'manual'};else delete dna.answers[key];}}return validateDna(dna,profile);
}
module.exports={schema,legacyDna,validateDna,projectLegacySetup,reconcileLegacyPatch};
