'use strict';
// Staged server-side boundary. No client/header/prompt can mint an admission.
const {normalizeEmail,verifiedPrincipal,deriveActorIdentity,hasCapability}=require('./client-access-domain.cjs');
const POLICY='pulso-business-content-v1';
const BUSINESS_AGENT='pulso-business';
const CONTENT_TOOL='pulso_business_content';
const deny=code=>{throw Object.assign(Error(code),{status:403});};
const id=value=>{if(typeof value!=='string'||! /^[a-zA-Z0-9_-]{2,160}$/.test(value))deny('canonical_context_required');return value;};
function createProductControlBoundary(deps){
 const issued=new WeakSet();
 async function scope(req,contextId){
  // Verify the actual token every time. Never trust req.pulsoVerifiedUser or body.actor.
  const token=req.headers?.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)deny('verified_login_required');
  const principal=verifiedPrincipal(await deps.verifyToken(token));
  const canonical=await deps.readSession(id(contextId));
  if(!canonical||canonical.archived===true)deny('canonical_session_required');
  const profileId=id(canonical.profileId);
  // Claims may narrow/reject, never select an effective profile or agent.
  const claims=[req.headers?.['x-pulso-profile-id'],req.body?.profileId,req.body?.context?.clientProfile?.id].filter(x=>x!=null);
  if(claims.some(x=>x!==profileId))deny('profile_claim_mismatch');
  const owner=await deps.readOwnerIdentity();
  const ownerMatches=principal.uid===owner?.uid&&principal.email===normalizeEmail(owner?.email);
  let actor;
  if(ownerMatches)actor={...principal,subjectId:'fe',businessProfileId:profileId,role:'owner'};
  else {
   if(profileId==='fe')deny('owner_identity_required');
   const access=await deps.readMembership(principal.uid,profileId);
   actor=deriveActorIdentity({...principal,email_verified:true},access,profileId);
   if(!hasCapability(access,'runtime:conversation'))deny('member_runtime_not_enabled');
  }
  return {contextId,profileId,actor,canonical,productControlAllowed:ownerMatches&&profileId==='fe'};
 }
 async function authorizeProductControl(req,contextId){
  const resolved=await scope(req,contextId);
  if(!resolved.productControlAllowed)deny('product_requires_fe_person_and_profile');
  return {contextId:resolved.contextId,profileId:resolved.profileId,actor:resolved.actor};
 }
 async function admitRuntime(req,contextId){
  const resolved=await scope(req,contextId);
  let agentId,sessionKey;
  if(resolved.productControlAllowed){
   agentId=resolved.canonical.agentId||'main';
   sessionKey=resolved.canonical.openclawSessionKey;
   const base=`agent:${agentId}:pulso:${contextId}`;
   if(typeof sessionKey!=='string'||(sessionKey!==base&&!sessionKey.startsWith(`${base}:`)))deny('canonical_runtime_required');
  }else{
   // Includes Fe while operating Sara. No reuse of owner/main transcripts.
   const b=resolved.canonical.businessRuntimeBinding;
   if(!b||b.policyId!==POLICY||b.agentId!==BUSINESS_AGENT||b.profileId!==resolved.profileId||b.actorUid!==resolved.actor.uid||!b.revision)deny('isolated_business_runtime_required');
   agentId=BUSINESS_AGENT;
   sessionKey=`agent:${agentId}:pulso:${contextId}:policy:${b.revision}`;
   if(b.sessionKey!==sessionKey)deny('business_runtime_binding_mismatch');
   // Consumer must prove effective policy from the host, not a browser declaration.
   if(!deps.verifyRuntimeBinding||await deps.verifyRuntimeBinding(b)!==true)deny('business_runtime_policy_unverified');
  }
  const admission=Object.freeze({contextId,profileId:resolved.profileId,actor:Object.freeze(resolved.actor),productControlAllowed:resolved.productControlAllowed,agentId,sessionKey});
  issued.add(admission);return admission;
 }
 function buildChatSend(admission,{message,idempotencyKey}){
  if(!admission||!issued.has(admission))deny('server_admission_required');
  if(typeof message!=='string'||typeof idempotencyKey!=='string'||!idempotencyKey)deny('chat_payload_invalid');
  return {sessionKey:admission.sessionKey,agentId:admission.agentId,message,idempotencyKey,
   suppressCommandInterpretation:!admission.productControlAllowed};
 }
 function checkToolCall(admission,event,ctx){
  const block=reason=>({block:true,blockReason:reason});
  if(!admission||!issued.has(admission))return block('server_admission_required');
  if(ctx?.sessionKey!==admission.sessionKey||ctx?.agentId!==admission.agentId)return block('runtime_scope_mismatch');
  if(admission.productControlAllowed)return undefined;
  if(event?.toolName!==CONTENT_TOOL)return block('business_runtime_content_only');
  if(event.params?.profileId!==admission.profileId||event.params?.contextId!==admission.contextId)return block('business_content_scope_mismatch');
  // This permits entry into a scoped broker, not arbitrary business writes.
  // Broker still authorizes the canonical object, action and revision independently.
  return undefined;
 }
 return {authorizeProductControl,admitRuntime,buildChatSend,checkToolCall};
}
module.exports={createProductControlBoundary,POLICY,BUSINESS_AGENT,CONTENT_TOOL};
