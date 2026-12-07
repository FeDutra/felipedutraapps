// Model/account identities are authoritative runtime metadata, never labels.
export const usableProfile = p => p && !['expired','error','missing','disabled'].includes(p.status)
  && !(Number(p.cooldownUntil)>Date.now()) && !(Number(p.disabledUntil)>Date.now());
export function buildModelCatalog(result, authResult) {
 const models=(result?.models||[]).filter(m=>m?.id&&m?.provider&&m.available!==false).map(m=>({...m,
  contextWindow:Number(m.contextWindow||0),thinkingLevels:m.thinkingLevels||[],thinkingDefault:m.thinkingDefault||'off'}));
 const providers=[...new Set(models.map(m=>m.provider))].map(id=>{
  const auth=(authResult?.providers||[]).find(p=>p.provider===id);
  const profiles=(auth?.profiles||[]).map(p=>({...p,id:p.profileId||p.id,type:p.type||'',status:p.status||'unknown',displayName:p.displayName||'',email:p.email||''}));
  const profileOrder=auth?.profileOrder||[];
  return {id,displayName:auth?.displayName||id,configured:true,profiles,profileOrder,
   resolvedAutomaticProfileId:profileOrder.find(x=>profiles.some(p=>p.id===x&&usableProfile(p)))||profiles.find(usableProfile)?.id||'',
   availability:'available',authStatus:auth?.status||'runtime',modelCount:models.filter(m=>m.provider===id).length};
 });
 return {models,providers};
}
export function scopeModelCatalog(catalog, profile) {
 if(!profile || profile.kind==='owner')return catalog;
 const bindings=Array.isArray(profile.modelBindings)?profile.modelBindings:[];
 const allowed=(model,b)=>b.provider===model.provider&&Array.isArray(b.modelIds)&&b.modelIds.includes(model.id);
 const providers=catalog.providers.map(p=>{
  const profiles=(p.profiles||[]).filter(a=>bindings.some(b=>b.provider===p.id&&b.authProfileId===a.id)&&usableProfile(a));
  return {...p,profiles,profileOrder:(p.profileOrder||[]).filter(id=>profiles.some(a=>a.id===id)),resolvedAutomaticProfileId:profiles[0]?.id||'',usageAccountEmail:'',usageWindows:[]};
 }).filter(p=>p.profiles.length);
 const models=catalog.models.filter(m=>providers.some(p=>p.id===m.provider&&p.profiles.some(p=>bindings.some(b=>b.authProfileId===p.id&&allowed(m,b)))));
 return {models,providers:providers.filter(p=>models.some(m=>m.provider===p.id))};
}
export function authorizedSelection(catalog, selection, profile) {
 const scoped=scopeModelCatalog(catalog,profile);
 const model=scoped.models.find(m=>m.id===selection?.modelId&&m.provider===selection.provider);
 if(!model)throw Error(profile?.kind==='client'?'profile_model_not_registered':'requested_model_not_available');
 const provider=scoped.providers.find(p=>p.id===model.provider);
 let authProfileId=String(selection.authProfileId||'');
 if(authProfileId&&!provider?.profiles.some(p=>p.id===authProfileId&&usableProfile(p)))throw Error('requested_auth_profile_unavailable');
 if(profile?.kind==='client'){
  // Automatic inside a client profile is still pinned to one of its own accounts.
  authProfileId=authProfileId||provider?.profiles.find(p=>profile.modelBindings.some(b=>b.provider===model.provider&&b.authProfileId===p.id&&b.modelIds.includes(model.id)))?.id||'';
  if(!profile.modelBindings.some(b=>b.provider===model.provider&&b.authProfileId===authProfileId&&b.modelIds.includes(model.id)))throw Error('profile_model_not_registered');
 }
 const thinkingLevel=String(selection.thinkingLevel||model.thinkingDefault||'off');
 if(model.thinkingLevels.length&&!model.thinkingLevels.some(l=>l.id===thinkingLevel))throw Error('requested_thinking_level_not_supported');
 return {model,authProfileId,thinkingLevel};
}
export async function applySessionModel(gateway,sessionKey,selection,catalog,profile) {
 const {model,authProfileId,thinkingLevel}=authorizedSelection(catalog,selection,profile);
 const result=await gateway.request('sessions.patch',{key:sessionKey,model:`${model.provider}/${model.id}${authProfileId?'@'+authProfileId:''}`,thinkingLevel},{timeoutMs:15000});
 const entry=result?.entry||{};
 if((result?.resolved?.modelProvider||entry.modelProvider||entry.providerOverride)!==model.provider||(result?.resolved?.model||entry.model||entry.modelOverride)!==model.id)throw Error('session_model_switch_not_confirmed');
 if(authProfileId&&entry.authProfileOverride!==authProfileId)throw Error('requested_auth_profile_not_confirmed');
 if(result?.liveSwitch?.status==='pending'||result?.liveSwitchPending)throw Error('session_model_switch_pending');
 return {provider:model.provider,modelId:model.id,modelName:model.name,thinkingLevel,contextWindow:model.contextWindow,
  authProfileId:entry.authProfileOverride||'',authProfileSource:entry.authProfileOverrideSource||'',gatewayResult:result};
}
export async function readSessionModelState(gateway,sessionKey,fallback=null) {
 const [result,metadata]=await Promise.all([
  gateway.request('sessions.list',{limit:100,search:sessionKey},{timeoutMs:15000}),
  gateway.request('chat.metadata',{sessionKey},{timeoutMs:15000}),
 ]);
 const session=(result.sessions||[]).find(s=>s.key===sessionKey);if(!session)return null;
 const account=metadata.accountSelection||{};
 const source=account.source||session.authProfileOverrideSource||'';
 const profileId=account.authProfileId||session.authProfileOverride||'';
 if(fallback&&(session.modelProvider!==fallback.provider||session.model!==fallback.modelId||(fallback.authProfileId&&profileId!==fallback.authProfileId)))throw Error('session_model_switch_not_confirmed');
 return {selectedModelProvider:session.modelProvider||'',selectedModelId:session.model||'',selectedModelName:fallback?.modelName||session.model||'',
  selectedThinkingLevel:session.thinkingLevel||'',selectedAuthProfileId:source==='user'?profileId:'',selectedResolvedAuthProfileId:profileId,
  selectedAuthProfileSource:source,selectedAuthSelectionMode:source==='user'?'explicit':'automatic',
  modelContextTokens:Number(session.contextTokens||0),modelTotalTokens:Number(session.totalTokens||0),modelUsageFresh:Boolean(session.totalTokensFresh),modelStateUpdatedAt:new Date().toISOString()};
}
