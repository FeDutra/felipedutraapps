// Admission before deterministic effects, attachments, model switches or chat.send.
// Business generic execution is closed until a separate host policy is proved.
import {createHash} from 'node:crypto';
const ROOT='workspaces/felipe_dutra';
const fail=(code,human)=>{throw Object.assign(Error(code),{runtimeAuthorityBlocked:true,humanMessage:human});};
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=x=>createHash('sha256').update(stable(x)).digest('hex');
let ownerIdentity;
async function lookupOwnerIdentity(){
 if(!ownerIdentity)ownerIdentity=(async()=>{
  const {GoogleAuth}=await import('google-auth-library');
  const auth=new GoogleAuth({keyFile:'/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json',scopes:['https://www.googleapis.com/auth/cloud-platform']});
  const token=await auth.getAccessToken();
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/projects/felipedutraapps/accounts:lookup',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({email:['felipemachadodutra@gmail.com']}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('owner_identity_unavailable');
  const user=(await response.json()).users?.[0];if(!user?.localId||user.email!=='felipemachadodutra@gmail.com'||!user.emailVerified)throw Error('owner_identity_unavailable');return {uid:user.localId,email:user.email};
 })().catch(error=>{ownerIdentity=null;throw error;});
 return ownerIdentity;
}
export async function enforceRuntimeAuthority(input,{readDocument,readOwnerIdentity=lookupOwnerIdentity}){
 const contextId=input.contextId||input.conversationId;
 if(typeof contextId!=='string'||! /^[a-zA-Z0-9_-]{2,160}$/.test(contextId))fail('canonical_context_required','Não consegui confirmar o contexto desta conversa. O pedido foi preservado, sem execução.');
 const validRequestId=typeof input.requestId==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(input.requestId);
 const personalAuthority=input.profileId==='nati'&&validRequestId?await readDocument(`${ROOT}/pulso_client_profiles/nati/pulso_request_authorities/${input.requestId}`):null;
 const globalAuthority=validRequestId?await readDocument(`${ROOT}/pulso_request_authorities/${input.requestId}`):null;
 const authorityCandidate=personalAuthority||globalAuthority;
 const personalSources=new Set(['firebase_verified_personal_ingress_v1','firebase_verified_personal_operator_ingress_v1','firebase_verified_personal_shared_ingress_v1']);
 const personal=personalSources.has(authorityCandidate?.source),sharedPersonal=authorityCandidate?.source==='firebase_verified_personal_shared_ingress_v1';
 const session=await readDocument(personal&&!sharedPersonal?`${ROOT}/pulso_client_profiles/nati/pulso_sessions/${contextId}`:`${ROOT}/pulso_sessions/${contextId}`);
 if(!session||session.archived===true)fail('canonical_session_required','Esta conversa não está disponível para execução. O pedido foi preservado.');
 const publicScope=session.publicSurface===true||contextId.startsWith('public_site_')||input.publicSurface===true||input.context?.publicSurface===true||input.context?.interface==='website_public'||input.source==='fe_site_public';
 if(publicScope){
  const requestId=input.requestId;
  const queued=typeof requestId==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(requestId)?await readDocument(`${ROOT}/pulso_requests/${requestId}`):null;
  const opaque=contextId.startsWith('public_site_')?contextId.slice('public_site_'.length):'';
  const publicKey=`agent:lotus-conversa:pulso:${opaque}`;
  if(!opaque||! /^[a-zA-Z0-9]+$/.test(opaque)||session.publicSurface!==true||session.bootstrapVersion!=='public-isolated-v1'||session.fallbackAllowed!==false||session.openclawSessionKey!==publicKey||!queued||queued.contextId!==contextId||queued.source!=='fe_site_public'||queued.publicSurface!==true||queued.openclawSessionKey!==publicKey||typeof queued.input!=='string'||(session.profileId&&session.profileId!=='public'))fail('public_canonical_scope_mismatch','Não foi possível confirmar o contexto público desta conversa. Nenhuma ação foi executada.');
  return {...input,input:queued.input,rawInput:queued.input,profileId:undefined,clientProfile:undefined,context:queued.context||{interface:'website_public',publicSurface:true},source:'fe_site_public',mode:'text',sessionKey:publicKey,openclawSessionKey:publicKey,runtimeActor:null,runtimeAuthority:{source:'public_canonical_scope',productControlAllowed:false}};
 }
 const profileId=personal?'nati':session.profileId||(!contextId.startsWith('client_')?'fe':null);
 const claims=[input.profileId,input.clientProfile?.id,input.context?.clientProfile?.id].filter(x=>x!=null);
 if(!profileId||claims.some(x=>x!==profileId))fail('runtime_profile_mismatch','O perfil desta conversa não foi confirmado. Nada foi executado.');
 const authority=authorityCandidate;
 const agentId=personal?authority?.command?.agentId:(session.agentId||'main'),base=`agent:${agentId}:pulso:${contextId}`,key=personal?authority?.command?.openclawSessionKey:(session.openclawSessionKey||base);
 if(typeof agentId!=='string'||! /^[a-z0-9_-]+$/.test(agentId)||typeof key!=='string'||(key!==base&&!key.startsWith(base+':')))fail('canonical_runtime_required','Não consegui confirmar o executor desta conversa. Nada foi executado.');
 if(personalSources.has(authority?.source)){
  const c=authority.command,a=authority.actor,profile=await readDocument(`${ROOT}/pulso_client_profiles/${profileId}`);
  const primary=a?.uid===profile?.primaryUid&&a?.email===profile?.primaryEmail&&a?.subjectId==='nati'&&a?.role==='primary';
  const operator=a?.email==='felipemachadodutra@gmail.com'&&a?.subjectId==='fe'&&a?.role==='operator';
  const sharedSession=sharedPersonal&&session.profileId==='fe'&&session.sharedWithPersonalNati===true&&Array.isArray(session.ambienteIds)&&session.ambienteIds.length>0&&session.ambienteIds.every(id=>['home','out'].includes(id))&&['home','out'].includes(session.originAmbiente);
  const privateSession=!sharedPersonal&&session.profileId==='nati'&&session.personalScope===true&&session.personalOwnerUid===profile?.primaryUid&&session.sharedWithMembers!==true&&['personal-isolated-v1','personal-isolated-v2'].includes(session.bootstrapVersion);
  const sourceMatchesRole=authority.source===(sharedPersonal?'firebase_verified_personal_shared_ingress_v1':operator?'firebase_verified_personal_operator_ingress_v1':'firebase_verified_personal_ingress_v1');
  if(authority.schema!==1||authority.requestId!==input.requestId||authority.contextId!==contextId||authority.profileId!=='nati'||profileId!=='nati'||(!sharedSession&&!privateSession)||session.fallbackAllowed!==false||!['nati','main'].includes(agentId)||!profile||profile.kind!=='personal'||profile.primaryEmail!=='natalia.bressan@gmail.com'||(!primary&&!operator)||!sourceMatchesRole||(profile.revision||0)!==authority.profileRevision||!c||digest(c)!==authority.commandHash||c.contextId!==contextId||c.requestId!==input.requestId||c.profileId!==profileId||c.openclawSessionKey!==key||c.actor?.uid!==a.uid||c.actor?.email!==a.email||c.actor?.subjectId!==a.subjectId||stable(c.actor)!==stable(a)||c.userId!==a.uid||c.requestedBy!==a.uid||(sharedPersonal?c.sharedPersonalEnvironment!==true:c.personalScope!==true))fail('personal_authority_invalid','Não consegui confirmar o acesso pessoal a esta conversa. O texto foi preservado.');
  return {...input,...c,...(sharedPersonal?{sharedPersonalEnvironment:true}:{personalScope:true}),deliveryMode:input.deliveryMode,idempotencyKey:input.idempotencyKey,sessionKey:key,openclawSessionKey:key,runtimeActor:a,runtimeAuthority:{source:authority.source,commandHash:authority.commandHash,personalIsolation:true,sharedEnvironment:sharedPersonal,productControlAllowed:false}};
 }
 if(authority?.source==='firebase_verified_trusted_member_ingress_v1'){
  const c=authority.command,a=authority.actor,allowed={'saraperondi9@gmail.com':'sara-perondi','almeidagabriela98@gmail.com':'gabriela-frinhani'};
  const membership=a?.uid?await readDocument(`${ROOT}/pulso_client_memberships/${a.uid}__${profileId}`):null;
  if(authority.schema!==1||authority.pilot!=='sara-trusted-team-v1'||authority.requestId!==input.requestId||authority.contextId!==contextId||authority.profileId!=='sara'||profileId!=='sara'||session.sharedWithMembers!==true||agentId!=='main'||!a?.uid||allowed[a.email]!==a.subjectId||!membership||membership.schema!==1||membership.uid!==a.uid||membership.email!==a.email||membership.profileId!==profileId||membership.status!=='active'||membership.subjectId!==a.subjectId||!['editor','viewer'].includes(membership.role)||membership.role!==a.role||(membership.revision||0)!==authority.membershipRevision||!c||digest(c)!==authority.commandHash||c.contextId!==contextId||c.requestId!==input.requestId||c.profileId!==profileId||c.openclawSessionKey!==key||c.actor?.uid!==a.uid||c.actor?.email!==a.email||c.actor?.subjectId!==a.subjectId||stable(c.actor)!==stable(a)||c.userId!==a.uid||c.requestedBy!==a.uid)fail('trusted_member_authority_invalid','O acesso desta pessoa à conversa compartilhada não foi confirmado. O texto foi preservado.');
  return {...input,...c,sharedWithMembers:true,trustedPilot:'sara-trusted-team-v1',deliveryMode:input.deliveryMode,idempotencyKey:input.idempotencyKey,sessionKey:key,openclawSessionKey:key,runtimeActor:a,runtimeAuthority:{source:authority.source,commandHash:authority.commandHash,pilot:authority.pilot,trustedPilot:true,productControlAllowed:false}};
 }
 if(authority){
  const c=authority.command,a=authority.actor;
  if(authority.schema!==1||authority.source!=='firebase_verified_ingress_v1'||authority.requestId!==input.requestId||authority.contextId!==contextId||authority.profileId!==profileId||!a?.uid||a.email!=='felipemachadodutra@gmail.com'||a.subjectId!=='fe'||!c||digest(c)!==authority.commandHash||c.contextId!==contextId||c.requestId!==input.requestId||c.profileId!==profileId||c.openclawSessionKey!==key||c.actor?.uid!==a.uid||c.actor?.email!==a.email||c.userId!==a.uid||c.requestedBy!==a.uid)fail('runtime_authority_invalid','A identidade deste pedido não foi confirmada. O pedido foi preservado, sem execução.');
  // Worker controls retry/steer mechanics; executable content stays in server snapshot.
  return {...input,...c,deliveryMode:input.deliveryMode,idempotencyKey:input.idempotencyKey,sessionKey:key,openclawSessionKey:key,runtimeActor:a,runtimeAuthority:{source:authority.source,commandHash:authority.commandHash}};
 }
 if(profileId!=='fe'){
  const queued=typeof input.requestId==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(input.requestId)?await readDocument(`${ROOT}/pulso_requests/${input.requestId}`):null;
  // Existing extraction and reply producers remain owner-only under live Rules.
  // Check their canonical request against Firebase's actual owner UID; neither
  // body.actor nor a claimed name can recover this legacy route for members.
  if(!queued||queued.contextId!==contextId||(queued.profileId&&queued.profileId!==profileId))fail('verified_owner_authority_required','Não consegui confirmar a identidade autenticada deste pedido. O texto foi preservado.');
  const owner=await readOwnerIdentity();
  if(!owner?.uid||owner.email!=='felipemachadodutra@gmail.com'||![owner.uid,owner.email].includes(queued.requestedBy))fail('owner_identity_required','A identidade deste pedido não tem acesso ao executor pessoal.');
  return {...input,profileId,sessionKey:key,openclawSessionKey:key,runtimeActor:{...owner,subjectId:'fe'},runtimeAuthority:{source:'legacy_verified_owner_queue',productControlAllowed:true}};
 }
 // Explicit temporary compatibility for existing Fe owner-only queue. Does NOT
 // attest a UID and must not be extended to members/business. No inferred Fe actor.
 return {...input,profileId:'fe',sessionKey:key,openclawSessionKey:key,runtimeActor:null,runtimeAuthority:{source:'legacy_owner_only_queue_unattested'}};
}
