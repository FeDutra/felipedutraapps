'use strict';
// Account selection belongs to the verified profile, never to request prose.
const OWNER_EMAIL='felipemachadodutra@gmail.com',NATI_EMAIL='natalia.bressan@gmail.com';
const fail=(message,status=403)=>{throw Object.assign(Error(message),{status});};
function normalize(email){return typeof email==='string'?email.trim().toLowerCase():'';}
function createPersonalConnectionsResolver({profileReader,ownerReader}={}){
 let services;
 function service(){if(services)return services;const {initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='personal-connections')||initializeApp({projectId:'felipedutraapps'},'personal-connections');return services={profile:async()=>{const d=await getFirestore(app).doc('workspaces/felipe_dutra/pulso_client_profiles/nati').get();return d.exists?d.data():null;},owner:()=>getAuth(app).getUserByEmail(OWNER_EMAIL)};}
 return async(user,profileId='fe')=>{
  if(!user?.uid||user.email_verified!==true)fail('sessão Google verificada necessária');
  const email=normalize(user.email);
  if(!['fe','nati'].includes(profileId))fail('associe uma conta própria a este perfil',409);
  const owner=email===OWNER_EMAIL?await(ownerReader||service().owner)():null;
  const isOwner=owner?.uid===user.uid&&normalize(owner.email)===OWNER_EMAIL;
  if(profileId==='fe'){
   if(!isOwner)fail('esta conexão pertence ao perfil Fe');
   return {profileId:'fe',email:OWNER_EMAIL,ownerUid:owner.uid,actorUid:user.uid,actorRole:'owner',client:'default',name:'Felipe'};
  }
  const profile=await(profileReader||service().profile)();
  if(!profile||profile.id!=='nati'||profile.kind!=='personal'||normalize(profile.primaryEmail)!==NATI_EMAIL||!profile.primaryUid)fail('titularidade da conexão Nati não confirmada',409);
  const primary=email===NATI_EMAIL&&user.uid===profile.primaryUid;
  if(!primary&&!isOwner)fail('esta conexão pertence ao perfil Nati');
  return {profileId:'nati',email:NATI_EMAIL,ownerUid:profile.primaryUid,actorUid:user.uid,actorRole:primary?'primary':'operator',client:'default',name:'Nati'};
 };
}
const WORKSPACE_SERVICES=['gmail','calendar','drive','docs','sheets','contacts'];
function googleConnectionPlan(scope,kind=scope.profileId==='fe'?'webmail':'workspace'){
 if(!['workspace','webmail'].includes(kind))fail('conexão Google inválida',400);
 const client=kind==='webmail'&&scope.profileId==='fe'?'pulso-mail':scope.client;
 const services=kind==='webmail'&&scope.profileId==='fe'?['gmail']:WORKSPACE_SERVICES;
 return {kind,client,services,args:['--client',client,'auth','add',scope.email,'--services',services.join(','),...(kind==='webmail'?['--extra-scopes=https://mail.google.com/']:[]),'--remote','--timeout=30m']};
}
function accountConsent(auth,scope,client=scope.client){return (auth?.accounts||[]).find(a=>normalize(a.email)===scope.email&&(a.client||'default')===client)||null;}
module.exports={OWNER_EMAIL,NATI_EMAIL,WORKSPACE_SERVICES,createPersonalConnectionsResolver,googleConnectionPlan,accountConsent};
