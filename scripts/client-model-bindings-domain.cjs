function validateModelBindings(input,catalog){
 if(!Array.isArray(input)||input.length>24)throw Error('associações de modelos inválidas');
 const seen=new Set();return input.map(binding=>{if(!binding||typeof binding.provider!=='string'||typeof binding.authProfileId!=='string'||!Array.isArray(binding.modelIds)||!binding.modelIds.length||binding.modelIds.length>100)throw Error('associação inválida');
 const provider=catalog.providers?.find(p=>p.id===binding.provider),profile=provider?.profiles?.find(p=>p.id===binding.authProfileId);
 if(!profile||['expired','error','missing','disabled'].includes(profile.status))throw Error('conta não disponível no catálogo canônico');
 const key=binding.provider+':'+binding.authProfileId;if(seen.has(key))throw Error('conta repetida');seen.add(key);
 const modelIds=[...new Set(binding.modelIds)];if(modelIds.some(id=>typeof id!=='string'||!catalog.models?.some(m=>m.provider===binding.provider&&m.id===id&&m.available!==false)))throw Error('modelo não disponível para esta conta');
 return {provider:binding.provider,authProfileId:binding.authProfileId,modelIds};});
}
function projectModelCatalog(catalog,profileId,bindings){return {...catalog,documentKind:'model_catalog',profileId,models:(catalog.models||[]).filter(m=>bindings.some(b=>b.provider===m.provider&&b.modelIds.includes(m.id))),providers:(catalog.providers||[]).filter(p=>bindings.some(b=>b.provider===p.id)).map(p=>{const ids=bindings.filter(b=>b.provider===p.id).map(b=>b.authProfileId);return {...p,profiles:(p.profiles||[]).filter(a=>ids.includes(a.id)),profileOrder:(p.profileOrder||[]).filter(id=>ids.includes(id)),resolvedAutomaticProfileId:ids.includes(p.resolvedAutomaticProfileId)?p.resolvedAutomaticProfileId:ids[0]};}),updatedAt:new Date()};}
module.exports={validateModelBindings,projectModelCatalog};
