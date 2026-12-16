'use strict';
const {createHash}=require('node:crypto');
const {verifiedPrincipal,membershipId,personalProfileAccess}=require('./client-access-domain.cjs');
const {trustedPilotIdentity,PILOT}=require('./trusted-member-pilot.cjs');
const {ALL_AMBIENTES,environmentScope,personalRecordScope,storageProfileId}=require('./personal-profile-scope.cjs');
const {OWNER_EMAIL}=require('./client-profile-domain.cjs');
const ROOT='workspaces/felipe_dutra';
const conversationRoot=(profileId,scope)=>profileId==='nati'&&scope!=='shared-owner'?`${ROOT}/pulso_client_profiles/${profileId}`:ROOT;
const conversationPath=(profileId,scope,collection,id)=>`${conversationRoot(profileId,scope)}/${collection}${id?'/'+id:''}`;
const fail=(code,status=403)=>{throw Object.assign(Error(code),{status});};
const id=x=>{if(typeof x!=='string'||!/^[a-zA-Z0-9_-]{2,160}$/.test(x))fail('invalid_identifier',400);return x;};
const text=x=>{if(typeof x!=='string'||!x.trim()||x.length>160)fail('invalid_session_label',400);return x.trim();};
function fields(input,allowed){if(Object.keys(input).some(k=>!allowed.includes(k)))fail('unsupported_session_field',400);}
function ambientes(input,profile){const allowed=profile.kind==='personal'?ALL_AMBIENTES:['business','studio'];if(!Array.isArray(input)||!input.length||input.length>allowed.length||input.some(x=>!allowed.includes(x)))fail('profile_environment_required',400);const ids=[...new Set(input)];if(profile.kind==='personal'&&environmentScope(ids)==='mixed')fail('mixed_personal_environment_scope',409);return ids;}
function createClientSessionsApi(deps={}){
 let services;
 function service(){if(services)return services;const{initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='client-sessions')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'client-sessions');return services={db:getFirestore(app),verify:t=>getAuth(app).verifyIdToken(t,true),owner:()=>getAuth(app).getUserByEmail(OWNER_EMAIL)};}
 const db=()=>deps.db||service().db;
 async function principal(req){const token=req.headers?.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)fail('verified_login_required',401);const verified=await(deps.verify||service().verify)(token);return {...verified,...verifiedPrincipal(verified)};}
 async function authorize(tx,user,profileId){
  const profileSnap=await tx.get(db().doc(`${ROOT}/pulso_client_profiles/${profileId}`));
  if(!profileSnap.exists||profileSnap.data().id!==profileId)fail('trusted_pilot_membership_required');
  const profile=profileSnap.data();
  if(profile.kind==='personal'){const actor=personalProfileAccess(user,profile,OWNER_EMAIL);return {actor,profile,mode:actor.role==='operator'?'personal-operator':'personal-primary'};}
  const membership=await tx.get(db().doc(`${ROOT}/pulso_client_memberships/${membershipId(user.uid,profileId)}`));
  const actor=trustedPilotIdentity(user,membership.data(),profileId);
  if(!actor||profile.kind!=='client')fail('trusted_pilot_membership_required');
  return {actor,profile,mode:'member'};
 }
 function scopedSession(session,auth,scope){
  if(!session||session.archived)fail('scoped_session_required');
  if(auth.mode.startsWith('personal')){
   if(scope==='shared-owner'){
    if(session.profileId!=='fe'||session.sharedWithPersonalNati!==true||personalRecordScope(session)!=='shared-owner')fail('shared_personal_session_required');
   }else if(session.profileId!==auth.profile.id||session.personalScope!==true||session.personalOwnerUid!==auth.profile.primaryUid||session.sharedWithMembers===true||personalRecordScope(session)!=='private')fail('personal_session_required');
  }else if(session.profileId!=='sara'||session.sharedWithMembers!==true)fail('shared_session_required');
  return session;
 }
 const publicSession=s=>{const {creationHash,...visible}=s;for(const field of ['createdAt','updatedAt'])if(visible[field]?.toDate)visible[field]=visible[field].toDate();return visible;};
 async function operate(req,input){
  const user=await principal(req);
  if(input.action==='ensureEnvironment'){
   fields(input,['action','profileId','ambiente']);const profileId=id(input.profileId),ambiente=input.ambiente;
   if(!ALL_AMBIENTES.includes(ambiente))fail('profile_environment_required',400);
   const ownerRequest=profileId==='fe';
   async function access(tx){
    if(!ownerRequest){const a=await authorize(tx,user,profileId);if(!a.mode.startsWith('personal')||!a.profile.ambienteIds?.includes(ambiente))fail('personal_environment_required');return a;}
    const owner=await (deps.owner||service().owner)();
    if(user.uid!==owner.uid||user.email!==OWNER_EMAIL||String(owner.email).toLowerCase()!==OWNER_EMAIL)fail('verified_owner_required');
    return {mode:'owner',actor:{uid:user.uid,name:'Fe'},profile:{id:'fe',kind:'owner',ambienteIds:ALL_AMBIENTES}};
   }
   const initial=await db().runTransaction(access),shared=['home','out'].includes(ambiente),scope=shared?'shared-owner':ownerRequest?'owner':'private',storedProfileId=shared||ownerRequest?'fe':profileId;
   let source=db().collection(conversationPath(profileId,scope,'pulso_sessions')).where('profileId','==',storedProfileId).where('originAmbiente','==',ambiente);
   if(shared)source=source.where('sharedWithPersonalNati','==',true);
   if(source.limit)source=source.limit(60);
   const candidates=(await source.get()).docs.filter(row=>{const r=row.data();return !r.archived&&(shared?r.sharedWithPersonalNati===true&&personalRecordScope(r)==='shared-owner':ownerRequest?r.profileId==='fe':r.profileId===profileId&&r.personalScope===true&&r.personalOwnerUid===initial.profile.primaryUid&&personalRecordScope(r)==='private');}).sort((a,b)=>a.id.localeCompare(b.id));
   const sessionId=candidates[0]?.id||(shared?'shared_fe_environment_'+ambiente:ownerRequest?'owner_environment_'+ambiente:'personal_'+profileId+'_environment_'+ambiente),ref=db().doc(conversationPath(profileId,scope,'pulso_sessions',sessionId));
   const session=await db().runTransaction(async tx=>{
    const current=await access(tx),old=await tx.get(ref),stateRef=db().doc(conversationPath(profileId,scope,'pulso_context_states',sessionId)),state=await tx.get(stateRef);
    if(old.exists){const record=old.data();if(record.archived||record.profileId!==storedProfileId||!((record.ambienteIds||[]).includes(ambiente)||record.originAmbiente===ambiente))fail('environment_session_conflict',409);if(!ownerRequest)scopedSession(record,current,scope);return publicSession({...record,ambienteIds:Array.isArray(record.ambienteIds)&&record.ambienteIds.length?record.ambienteIds:[ambiente]});}
    if(state.exists)fail('environment_state_conflict',409);
    const now=new Date(),agentId=shared||ownerRequest?'main':'nati',metadata=shared?{sharedWithPersonalNati:true,sharedPersonalProfileIds:['nati']}:ownerRequest?{}:{personalScope:true,personalOwnerUid:current.profile.primaryUid,sharedWithMembers:false};
    const record={id:sessionId,label:ambiente,profileId:storedProfileId,areaId:null,ambienteIds:[ambiente],originAmbiente:ambiente,createdBy:current.actor.uid,createdByName:current.actor.name,agentId,openclawSessionKey:`agent:${agentId}:pulso:${sessionId}`,runtimeStatus:'ready',bootstrapVersion:shared?'personal-shared-environment-v1':ownerRequest?'owner-environment-v1':'personal-isolated-v2',fallbackAllowed:false,isDefault:false,archived:false,revision:1,...metadata,createdAt:now,updatedAt:now};
    tx.create(ref,record);tx.create(stateRef,{contextId:sessionId,profileId:storedProfileId,ambienteIds:[ambiente],originAmbiente:ambiente,...metadata,updatedAt:now});return publicSession(record);
   });return {session};
  }
  if(input.action==='list'){
   fields(input,['action','profileId']);const profileId=id(input.profileId);const initial=await db().runTransaction(tx=>authorize(tx,user,profileId)),sources=[];
   if(initial.mode.startsWith('personal')){
    sources.push({scope:'private',snapshot:await db().collection(conversationPath(profileId,'private','pulso_sessions')).where('profileId','==',profileId).get()});
    sources.push({scope:'shared-owner',snapshot:await db().collection(conversationPath(profileId,'shared-owner','pulso_sessions')).where('profileId','==','fe').where('sharedWithPersonalNati','==',true).get()});
   }else{let source=db().collection(conversationPath(profileId,'member','pulso_sessions')).where('profileId','==',profileId);if(initial.mode==='member')source=source.where('sharedWithMembers','==',true);sources.push({scope:'member',snapshot:await source.get()});}
   const sessions=[];
   for(const source of sources)for(const row of source.snapshot.docs){if(row.data().archived||(initial.mode.startsWith('personal')&&personalRecordScope(row.data())!==source.scope))continue;const session=await db().runTransaction(async tx=>{const auth=await authorize(tx,user,profileId),ref=db().doc(conversationPath(profileId,source.scope,'pulso_sessions',row.id)),s=scopedSession((await tx.get(ref)).data(),auth,source.scope),stateRef=db().doc(conversationPath(profileId,source.scope,'pulso_context_states',row.id)),state=await tx.get(stateRef),personal=auth.mode.startsWith('personal');if(source.scope==='shared-owner')return publicSession({...s,personalEnvironmentScope:'shared-owner',effectiveProfileId:'nati'});if(state.exists&&(state.data().profileId!==profileId||(personal?(state.data().personalScope!==true||state.data().personalOwnerUid!==auth.profile.primaryUid):state.data().sharedWithMembers!==true)))fail(personal?'personal_state_conflict':'shared_state_conflict',409);const agentId=personal?'nati':'main',expected=`agent:${agentId}:pulso:${row.id}`;if(s.openclawSessionKey&&s.openclawSessionKey!==expected)fail('scoped_runtime_conflict',409);const next={...s,id:row.id,agentId,openclawSessionKey:expected,runtimeStatus:'ready',bootstrapVersion:personal?'personal-isolated-v2':'trusted-pilot-lazy-v1',...(personal?{personalScope:true,personalOwnerUid:auth.profile.primaryUid}:{sharedWithMembers:true,trustedPilot:PILOT}),...(!s.openclawSessionKey||s.runtimeStatus!=='ready'?{revision:(s.revision||0)+1,updatedAt:new Date()}:{})};tx.set(ref,next);if(!state.exists)tx.create(stateRef,{contextId:row.id,profileId,...(personal?{personalScope:true,personalOwnerUid:auth.profile.primaryUid}:{sharedWithMembers:true}),updatedAt:new Date()});return publicSession(next);});sessions.push(session);}
   return {sessions,profileId:initial.profile.id};
  }
  if(input.action==='create'){
   fields(input,['action','profileId','requestId','label','originAmbiente','ambienteIds','areaId']);const profileId=id(input.profileId),requestId=id(input.requestId),label=text(input.label);
   const auth=await db().runTransaction(tx=>authorize(tx,user,profileId)),ambienteIds=ambientes(input.ambienteIds||[input.originAmbiente||'business'],auth.profile),originAmbiente=input.originAmbiente||ambienteIds[0];if(!ambienteIds.includes(originAmbiente))fail('profile_environment_required',400);const personal=auth.mode.startsWith('personal'),scope=personal?environmentScope(ambienteIds):'member',storedProfileId=personal?storageProfileId(scope):profileId;
   const prefix=personal?(scope==='shared-owner'?'shared_fe_':'personal_'+profileId+'_'):'client_'+profileId+'_shared_',sessionId=prefix+createHash('sha256').update(user.uid+'\0'+requestId).digest('hex').slice(0,24),ref=db().doc(conversationPath(profileId,scope,'pulso_sessions',sessionId)),creationHash=createHash('sha256').update(JSON.stringify({uid:user.uid,profileId,label,ambienteIds,originAmbiente,areaId:input.areaId||null})).digest('hex');
   const session=await db().runTransaction(async tx=>{const current=await authorize(tx,user,profileId),personal=current.mode.startsWith('personal');if(ambienteIds.some(a=>!current.profile.ambienteIds?.includes(a)))fail('profile_environment_required');const old=await tx.get(ref),area=input.areaId?await tx.get(db().doc(conversationPath(profileId,scope,'pulso_areas',id(input.areaId)))):null;if(area&&(!area.exists||area.data().profileId!==storedProfileId||personalRecordScope(area.data())!==scope||(personal?false:area.data().sharedWithMembers!==true)))fail('scoped_area_required');if(old.exists){if(old.data().creationHash!==creationHash)fail('session_request_conflict',409);return publicSession(scopedSession(old.data(),current,scope));}const now=new Date(),agentId=personal?'nati':'main',record={id:sessionId,label,profileId:storedProfileId,areaId:input.areaId||null,ambienteIds,originAmbiente,createdBy:current.actor.uid,createdByName:current.actor.name,agentId:scope==='shared-owner'?'main':agentId,openclawSessionKey:scope==='shared-owner'?`agent:main:pulso:${sessionId}`:`agent:${agentId}:pulso:${sessionId}`,runtimeStatus:'ready',bootstrapVersion:scope==='shared-owner'?'personal-shared-environment-v1':personal?'personal-isolated-v2':'trusted-pilot-lazy-v1',fallbackAllowed:false,isDefault:false,archived:false,revision:1,creationHash,...(scope==='shared-owner'?{sharedWithPersonalNati:true,sharedPersonalProfileIds:['nati']} : personal?{personalScope:true,personalOwnerUid:current.profile.primaryUid,sharedWithMembers:false}:{sharedWithMembers:true,trustedPilot:PILOT}),createdAt:now,updatedAt:now};const stateRef=db().doc(conversationPath(profileId,scope,'pulso_context_states',sessionId)),state=await tx.get(stateRef);if(state.exists)fail(personal?'personal_state_conflict':'shared_state_conflict',409);tx.create(ref,record);tx.create(stateRef,{contextId:sessionId,profileId:storedProfileId,ambienteIds,originAmbiente,...(scope==='shared-owner'?{sharedWithPersonalNati:true,sharedPersonalProfileIds:['nati']}:personal?{personalScope:true,personalOwnerUid:current.profile.primaryUid}:{sharedWithMembers:true}),updatedAt:now});return publicSession({...record,...(scope==='shared-owner'?{personalEnvironmentScope:'shared-owner',effectiveProfileId:'nati'}:{})});});return {session};
  }
  if(input.action==='update'){
   fields(input,['action','profileId','contextId','revision','label','archived','ambienteIds']);const profileId=id(input.profileId),contextId=id(input.contextId);if(!Number.isSafeInteger(input.revision)||input.revision<0)fail('session_revision_required',400);if(input.archived!==undefined&&input.archived!==true)fail('invalid_session_archive',400);if(input.label===undefined&&input.archived===undefined&&input.ambienteIds===undefined)fail('empty_session_update',400);const auth=await db().runTransaction(tx=>authorize(tx,user,profileId));let scope='member',ref=db().doc(conversationPath(profileId,scope,'pulso_sessions',contextId));if(auth.mode.startsWith('personal')){const privateRef=db().doc(conversationPath(profileId,'private','pulso_sessions',contextId)),sharedRef=db().doc(conversationPath(profileId,'shared-owner','pulso_sessions',contextId)),privateSnap=await privateRef.get(),sharedSnap=await sharedRef.get();if(privateSnap.exists){scope='private';ref=privateRef;}else if(sharedSnap.exists){scope='shared-owner';ref=sharedRef;}else fail('scoped_session_required');}
   const session=await db().runTransaction(async tx=>{const current=await authorize(tx,user,profileId),snap=await tx.get(ref);if(!snap.exists)fail('scoped_session_required');const old=scopedSession(snap.data(),current,scope);if((old.revision||0)!==input.revision)fail('session_revision_conflict',409);const ids=input.ambienteIds?ambientes(input.ambienteIds,current.profile):old.ambienteIds;if(ids.some(a=>!current.profile.ambienteIds.includes(a))||(current.mode.startsWith('personal')&&environmentScope(ids)!==scope))fail('profile_environment_required');const next={...old,...(input.label!==undefined?{label:text(input.label)}:{}),...(input.archived?{archived:true}:{}),ambienteIds:ids,revision:(old.revision||0)+1,updatedAt:new Date()};tx.set(ref,next);return publicSession({...next,...(scope==='shared-owner'?{personalEnvironmentScope:'shared-owner',effectiveProfileId:'nati'}:{})});});return {session};
  }
  fail('invalid_session_action',400);
 }
 async function handle(req,res,pathname){if(pathname.replace(/\/$/,'')!=='/api/pulso/client-sessions')return false;const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};try{if(req.method!=='POST')fail('method_not_allowed',405);let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>16000)fail('session_request_too_large',413);}send(200,await operate(req,JSON.parse(raw||'{}')));}catch(error){send(error.status||503,{error:error.status?error.message:'client_sessions_unavailable'});}return true;}
 return {handle,operate};
}
module.exports={createClientSessionsApi};
