const crypto=require('node:crypto');

const OWNER_ROLE='owner';
const ROLES={
 viewer:new Set(['profile:read','content:read']),
 editor:new Set(['profile:read','content:read','content:write']),
};
const STATUSES=new Set(['pending','active','revoked']);

function normalizeEmail(value){
 if(typeof value!=='string')throw Error('e-mail inválido');
 const email=value.trim().toLocaleLowerCase('en-US');
 if(email.length<3||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('e-mail inválido');
 return email;
}
function accessSubjectId(value){
 if(typeof value!=='string'||!/^[a-z][a-z0-9_-]{2,63}$/.test(value))throw Error('pessoa inválida');
 return value;
}
function accessProfileId(value){
 if(typeof value!=='string'||!/^[a-z][a-z0-9_-]{1,63}$/.test(value))throw Error('perfil inválido');
 return value;
}
function accessRole(value){
 if(!Object.hasOwn(ROLES,value))throw Error('papel inválido');
 return value;
}
function invitationId(email,profileId){
 return crypto.createHash('sha256').update(`${normalizeEmail(email)}\0${accessProfileId(profileId)}`).digest('hex');
}
function membershipId(uid,profileId){
 if(typeof uid!=='string'||!/^[a-zA-Z0-9:_-]{3,160}$/.test(uid))throw Error('identidade inválida');
 return `${uid}__${accessProfileId(profileId)}`;
}
function capabilitiesForRole(role){
 if(role===OWNER_ROLE)return new Set(['profile:read','profile:manage','content:read','content:write','runtime:conversation','account:manage']);
 return new Set(ROLES[accessRole(role)]);
}
function hasCapability(access,capability){
 return access?.status==='active'&&capabilitiesForRole(access.role).has(capability);
}
function verifiedPrincipal(principal){
 if(!principal?.uid||principal.email_verified!==true)throw Object.assign(Error('identidade verificada necessária'),{status:403});
 return {uid:principal.uid,email:normalizeEmail(principal.email)};
}
function deriveActorIdentity(principal,access,effectiveProfileId){
 const verified=verifiedPrincipal(principal),profileId=accessProfileId(effectiveProfileId);
 if(!access||access.status!=='active'||access.uid!==verified.uid||normalizeEmail(access.email)!==verified.email||access.profileId!==profileId)throw Object.assign(Error('identidade e acesso não correspondem'),{status:403});
 return {uid:verified.uid,email:verified.email,subjectId:accessSubjectId(access.subjectId),businessProfileId:profileId,role:access.role};
}
function personalProfileIdentity(principal,profile){
 const verified=verifiedPrincipal(principal);
 if(!profile||profile.kind!=='personal'||profile.id!=='nati'||normalizeEmail(profile.primaryEmail)!==verified.email||
   (profile.primaryUid&&profile.primaryUid!==verified.uid))throw Object.assign(Error('perfil pessoal não autorizado para esta conta'),{status:403});
 return {uid:verified.uid,email:verified.email,subjectId:'nati',name:typeof principal.name==='string'&&principal.name.trim()?principal.name.trim().slice(0,120):'Nati',businessProfileId:profile.id,role:'primary'};
}
function personalProfileAccess(principal,profile,ownerEmail){
 try{return {...personalProfileIdentity(principal,profile),access:'personal-primary',accessRole:'primary'};}
 catch(error){
  const verified=verifiedPrincipal(principal);
  if(normalizeEmail(verified.email)!==normalizeEmail(ownerEmail)||profile?.kind!=='personal'||profile?.id!=='nati')throw error;
  return {uid:verified.uid,email:verified.email,subjectId:'fe',name:typeof principal.name==='string'&&principal.name.trim()?principal.name.trim().slice(0,120):'Fe',businessProfileId:profile.id,role:'operator',access:'personal-operator',accessRole:'operator'};
 }
}
function projectPersonalProfile(profile,actor){
 return {...profile,access:actor.access,accessRole:actor.accessRole,runtimeAccess:'personal-isolated'};
}
function isProductController(principal,effectiveProfileId,ownerEmail){
 try{
  const verified=verifiedPrincipal(principal);
  return verified.email===normalizeEmail(ownerEmail)&&accessProfileId(effectiveProfileId)==='fe';
 }catch{return false;}
}
function normalizeInvitation(input,current){
 const email=normalizeEmail(input.email),profileId=accessProfileId(input.profileId),role=accessRole(input.role),subjectId=accessSubjectId(input.subjectId);
 const revision=Number(input.revision);
 if(current&&current.revision!==revision)throw Object.assign(Error('o acesso mudou · recarregue antes de salvar'),{status:409});
 if(!current&&revision!==0)throw Object.assign(Error('revisão inicial inválida'),{status:409});
 return {schema:1,id:invitationId(email,profileId),subjectId,email,profileId,role,status:'pending',revision:revision+1};
}
function validateMembership(record,principal,profileId){
 if(!record||record.schema!==1||record.uid!==principal.uid||record.email!==normalizeEmail(principal.email)||record.profileId!==accessProfileId(profileId)||!STATUSES.has(record.status))return null;
 accessRole(record.role);accessSubjectId(record.subjectId);
 return record;
}
function projectMemberProfile(profile,membership,principal){
 const trusted=principal&&require('./trusted-member-pilot.cjs').trustedPilotIdentity(principal,membership,profile.id);
 return {...profile,ambienteIds:['business','studio'],modelBindings:[],sources:[],linkedContextIds:[],contextIds:[`client_${profile.id}_team`],areaIds:[],access:'member-pilot',accessRole:membership.role,runtimeAccess:trusted?'trusted-pilot':'blocked',...(trusted?{trustedPilot:true}:{}),capabilities:membership.role==='viewer'?'read':'edit'};
}

module.exports={OWNER_ROLE,ROLES,normalizeEmail,accessSubjectId,accessProfileId,accessRole,invitationId,membershipId,capabilitiesForRole,hasCapability,verifiedPrincipal,deriveActorIdentity,personalProfileIdentity,personalProfileAccess,projectPersonalProfile,isProductController,normalizeInvitation,validateMembership,projectMemberProfile};
