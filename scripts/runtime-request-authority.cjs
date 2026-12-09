'use strict';
const {createHash}=require('node:crypto');
const {verifiedPrincipal,normalizeEmail,membershipId}=require('./client-access-domain.cjs');
const {trustedPilotIdentity,PILOT}=require('./trusted-member-pilot.cjs');
const OWNER=require('./client-profile-domain.cjs').OWNER_EMAIL;
const ROOT='workspaces/felipe_dutra';
const fail=(code,status=403)=>{throw Object.assign(Error(code),{status:status});};
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(x);
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=x=>createHash('sha256').update(stable(x)).digest('hex');
// The authority stores a frozen executable snapshot; progress/status writes to
// pulso_requests never become authority for the input, actor, profile or session.
function createRuntimeRequestAuthority(deps={}){
 let services;
 function service(){if(services)return services;const{initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='runtime-authority')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'runtime-authority'),auth=getAuth(app);return services={db:getFirestore(app),verify:t=>auth.verifyIdToken(t,true),owner:()=>auth.getUserByEmail(OWNER)};}
 const db=()=>deps.db||service().db;
 async function submit(req,input){
  const token=req.headers?.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)fail('verified_login_required',401);
  const verified=await (deps.verify||service().verify)(token),principal=verifiedPrincipal(verified);
  const owner=await (deps.owner||service().owner)();
  const isOwner=principal.uid===owner.uid&&principal.email===normalizeEmail(owner.email)&&principal.email===OWNER;
  if(!validId(input.requestId)||!validId(input.contextId)||typeof input.input!=='string'||input.input.length>500000)fail('invalid_runtime_request',400);
  if(Array.isArray(input.attachments)&&input.attachments.length)fail('attachment_authority_not_integrated',409);
  const snapshot=await db().doc(`${ROOT}/pulso_sessions/${input.contextId}`).get(),session=snapshot.exists?snapshot.data():null;
  if(!session||session.archived)fail('canonical_session_required');
  // Legacy personal sessions have no profileId. A client prefix or any explicit
  // non-fe assignment is never interpreted as personal, even if body says fe.
  const profileId=session.profileId||(!input.contextId.startsWith('client_')?'fe':null);
  if(!profileId)fail('canonical_profile_required');
  let memberRecord=null,actor={...principal,subjectId:'fe',name:typeof verified.name==='string'&&verified.name.trim()?verified.name.trim().slice(0,120):'Fe',role:'owner',businessProfileId:profileId};
  if(!isOwner){
   memberRecord=(await db().doc(`${ROOT}/pulso_client_memberships/${membershipId(principal.uid,profileId)}`).get()).data();
   const identity=trustedPilotIdentity({...verified,...principal},memberRecord,profileId);
   if(!identity)fail('trusted_pilot_membership_required');
   if(session.sharedWithMembers!==true)fail('shared_session_required');
   actor=identity;
   if(Object.keys(input).some(key=>['agentId','sessionKey','openclawSessionKey','runtimeSessionKey','modelSelection','executionTarget','runtimeAuthority','actor','userId','requestedBy','requestType','operation'].includes(key)))fail('member_authority_field_forbidden',400);
  }
  if([input.profileId,req.headers?.['x-pulso-client-profile']].filter(x=>x!=null).some(x=>x!==profileId))fail('profile_claim_mismatch');
  // The verified owner retains conversations in every canonical business profile.
  const agentId=session.agentId||'main',base=`agent:${agentId}:pulso:${input.contextId}`,sessionKey=session.openclawSessionKey||base;
  if(!isOwner&&agentId!=='main')fail('shared_runtime_required');
  if(typeof agentId!=='string'||! /^[a-z0-9_-]+$/.test(agentId)||typeof sessionKey!=='string'||(sessionKey!==base&&!sessionKey.startsWith(base+':')))fail('canonical_runtime_required');
  // Presentation/routing metadata is frozen too, but can never replace actor,
  // profile, executable input, source or the canonical runtime/session binding.
  const metadata={};
  for(const field of ['displayInput','messageId','areaId','areaRef','secondaryAreaRefs','chatId','contextWindow','workspaceScope','routing','approvalMode','clientCreatedAtMs','executionTarget']){
   if(input[field]!==undefined&&(isOwner||!['executionTarget','routing','approvalMode','contextWindow'].includes(field)))metadata[field]=input[field];
  }
  const context={};
  for(const field of isOwner?['userName','currentRoute','reusableContext']:['currentRoute'])if(input.context?.[field]!==undefined)context[field]=input.context[field];
  if(!isOwner)context.userName=actor.name;
  const command={...metadata,...(session.sharedWithMembers===true?{sharedWithMembers:true}:{}),requestId:input.requestId,contextId:input.contextId,conversationId:input.contextId,profileId,openclawSessionKey:sessionKey,sessionKey,agentId,input:input.input,rawInput:input.input,mode:input.mode==='presence'||input.originMode==='presence'?'presence':input.mode==='voice'?'voice':'text',requestType:'conversation_command',source:'pulso_live',attachments:Array.isArray(input.attachments)?input.attachments:[],context:{...context,locale:'pt-BR',timezone:'America/Sao_Paulo',interface:'pulso'},requestedBy:actor.uid,userId:actor.uid,actor};
  const authority={schema:1,source:isOwner?'firebase_verified_ingress_v1':'firebase_verified_trusted_member_ingress_v1',...(isOwner?{}:{pilot:PILOT,membershipRevision:memberRecord.revision||0}),requestId:input.requestId,contextId:input.contextId,profileId,actor,command,commandHash:digest(command)};
  const ref=db().doc(`${ROOT}/pulso_request_authorities/${input.requestId}`),queue=db().doc(`${ROOT}/pulso_requests/${input.requestId}`);
  await db().runTransaction(async tx=>{
   const [a,q,s,m]=await Promise.all([tx.get(ref),tx.get(queue),tx.get(db().doc(`${ROOT}/pulso_sessions/${input.contextId}`)),isOwner?null:tx.get(db().doc(`${ROOT}/pulso_client_memberships/${membershipId(actor.uid,profileId)}`))]);
   if(!isOwner&&(!trustedPilotIdentity({...verified,...principal},m?.data(),profileId)||stable(m.data())!==stable(memberRecord)))fail('trusted_pilot_membership_changed',409);
   if(!s.exists||stable(s.data())!==stable(session))fail('canonical_session_changed',409);
   if(a.exists||q.exists){if(a.exists&&q.exists&&a.data().commandHash===authority.commandHash)return;fail('request_id_conflict',409);}
   tx.create(ref,authority);tx.create(queue,{...command,...(isOwner?{}:{sharedWithMembers:true,trustedPilot:PILOT}),id:input.requestId,status:'queued_for_openclaw',origin:'lotus_live',requestedAt:new Date(),createdAt:new Date(),updatedAt:new Date(),archived:false});
  });
  return {id:input.requestId,requestId:input.requestId,contextId:input.contextId,profileId,actor:authority.actor,commandHash:authority.commandHash,status:'queued_for_openclaw'};
 }
 const handle=async(req,res,pathname)=>{
  if(pathname!=='/api/pulso/runtime-requests')return false;
  const send=(status,x)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(x));};
  try{if(req.method!=='POST'){send(405,{error:'method_not_allowed'});return true;}let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>1000000)fail('request_too_large',413);}send(200,await submit(req,JSON.parse(raw||'{}')));}
  catch(e){send(e.status||503,{error:e.status?e.message:'runtime_authority_unavailable'});}return true;
 };
 return {submit,handle};
}
module.exports={createRuntimeRequestAuthority,digest,ROOT};
