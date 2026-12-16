const {CLIENTS,FE,NATI,OWNER_EMAIL,NATI_EMAIL,validatePatch,appendSources}=require('./client-profile-domain.cjs');
const {validateDna,projectLegacySetup,reconcileLegacyPatch}=require('./business-dna-domain.cjs');
const {validateModelBindings,projectModelCatalog}=require('./client-model-bindings-domain.cjs');
const {normalizeEmail,accessSubjectId,accessRole,invitationId,membershipId,hasCapability,personalProfileIdentity,personalProfileAccess,projectPersonalProfile,isProductController,normalizeInvitation,validateMembership,projectMemberProfile}=require('./client-access-domain.cjs');
const ROOT='workspaces/felipe_dutra';
const SESSION_AUTH_ERRORS=new Set(['auth/id-token-expired','auth/argument-error','auth/invalid-id-token','auth/id-token-revoked','auth/user-disabled','auth/user-not-found']);
function clientProfileError(error){
 if(SESSION_AUTH_ERRORS.has(error?.code))return {status:401,message:'sessão não confirmada · entre novamente; rascunhos preservados'};
 if(error?.status)return {status:error.status,message:error.message};
 if(error?.code==='MODULE_NOT_FOUND'||error?.code==='ERR_MODULE_NOT_FOUND'||/Firebase|credential|token|credentials|private key|service account/i.test(error?.message||'')||/^(?:app\/|auth\/)/.test(error?.code||''))return {status:503,message:'conexão temporariamente indisponível · rascunhos preservados; não é necessário refazer login'};
 return {status:409,message:error?.message||'não foi possível concluir a alteração'};
}

function createClientProfilesApi(deps={}){
 let services, ensurePromise, ownerUidPromise;
 function service(){if(services)return services;const{initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='client-profiles')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'client-profiles'),auth=getAuth(app);return services={db:getFirestore(app),verify:t=>auth.verifyIdToken(t,true),ownerUid:async()=> (await auth.getUserByEmail(OWNER_EMAIL)).uid};}
 const db=()=>deps.db||service().db;
 const principal=async req=>{if(req.pulsoVerifiedUser)return req.pulsoVerifiedUser;const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token)throw Object.assign(Error('sessão necessária'),{status:401});const user=await (deps.verify||service().verify)(token);if(!user?.email||!user.email_verified||!user.uid)throw Object.assign(Error('use uma conta Google com e-mail verificado'),{status:403});return user;};
 const ownerUid=()=>ownerUidPromise||=(deps.ownerUid?Promise.resolve(typeof deps.ownerUid==='function'?deps.ownerUid():deps.ownerUid):service().ownerUid());
 const isOwner=user=>normalizeEmail(user.email)===OWNER_EMAIL;
 const membership=async(user,profileId)=>{const snap=await db().doc(`${ROOT}/pulso_client_memberships/${membershipId(user.uid,profileId)}`).get();return snap.exists?validateMembership(snap.data(),user,profileId):null;};
 const get=async id=>{if(id==='fe')return FE;if(id==='nati'){const doc=await db().doc(`${ROOT}/pulso_client_profiles/nati`).get();if(!doc.exists)throw Error('perfil ainda não preparado');return doc.data();}if(!CLIENTS.some(p=>p.id===id))throw Error('perfil não disponível');const doc=await db().doc(`${ROOT}/pulso_client_profiles/${id}`).get();if(!doc.exists)throw Error('perfil ainda não preparado');return doc.data();};
 const ensurePersonal=async user=>{if(normalizeEmail(user.email)!==NATI_EMAIL)throw Object.assign(Error('perfil pessoal não autorizado para esta conta'),{status:403});const ref=db().doc(`${ROOT}/pulso_client_profiles/nati`);await db().runTransaction(async tx=>{const old=await tx.get(ref),now=new Date();if(!old.exists){tx.create(ref,{...NATI,primaryUid:user.uid,createdAt:now,updatedAt:now});return;}personalProfileIdentity(user,old.data());});return get('nati');};
 const authorize=async(req,profileId,capability='profile:read')=>{const user=await principal(req);if(profileId==='nati'){const profile=await get('nati'),actor=personalProfileAccess(user,profile,OWNER_EMAIL);return {schema:1,...actor,profileId:'nati',status:'active',dataOwnerUid:profile.primaryUid,capability};}if(isOwner(user))return {schema:1,uid:user.uid,email:normalizeEmail(user.email),profileId,role:'owner',status:'active',dataOwnerUid:user.uid};if(profileId==='fe')throw Object.assign(Error('perfil não disponível'),{status:403});const access=await membership(user,profileId);if(!hasCapability(access,capability))throw Object.assign(Error(access?.status==='revoked'?'acesso revogado':'perfil não autorizado para esta conta'),{status:403});return {...access,dataOwnerUid:await ownerUid()};};
 const authorizeProductControl=async(req,effectiveProfileId)=>{const user=await principal(req);if(!isProductController(user,effectiveProfileId,OWNER_EMAIL))throw Object.assign(Error('alterações do produto exigem identidade Fe verificada no perfil fe'),{status:403});return {uid:user.uid,email:normalizeEmail(user.email),subjectId:'fe',effectiveProfileId:'fe'};};
 const allowedProfiles=async user=>{if(normalizeEmail(user.email)===NATI_EMAIL){const profile=await ensurePersonal(user),actor=personalProfileAccess(user,profile,OWNER_EMAIL);return [projectPersonalProfile(profile,actor)];}if(isOwner(user)){const database=db(),ids=[...CLIENTS.map(p=>p.id),'nati'],refs=ids.map(id=>database.doc(`${ROOT}/pulso_client_profiles/${id}`)),snapshots=typeof database.getAll==='function'?await database.getAll(...refs):await Promise.all(refs.map(ref=>ref.get())),clientProfiles=CLIENTS.map((seed,index)=>{const snapshot=snapshots[index];if(!snapshot.exists)throw Error('perfil ainda não preparado');return snapshot.data();}),personalSnapshot=snapshots.at(-1),personal=personalSnapshot?.exists?personalSnapshot.data():null;return [FE,...clientProfiles,...(personal?[projectPersonalProfile(personal,personalProfileAccess(user,personal,OWNER_EMAIL))]:[])];}const rows=[];for(const seed of CLIENTS){const access=await membership(user,seed.id);if(hasCapability(access,'profile:read'))rows.push(projectMemberProfile(await get(seed.id),access,user));}return rows;};
 const provision=async()=>{for(const seed of CLIENTS){const ref=db().doc(`${ROOT}/pulso_client_profiles/${seed.id}`);await db().runTransaction(async tx=>{if((await tx.get(ref)).exists)return;const now=new Date();tx.create(ref,{...seed,modelBindings:seed.modelBindings||[],createdAt:now,updatedAt:now});const areas=[['estrategia','ESTRATÉGIA E MARCA'],['comercial','COMERCIAL E CAMPANHAS'],['operacao','OPERAÇÃO E FINANCEIRO']];areas.forEach(([suffix,name],index)=>tx.create(db().doc(`${ROOT}/pulso_areas/client_${seed.id}_${suffix}`),{id:`client_${seed.id}_${suffix}`,profileId:seed.id,name,status:'active',type:'business',order:index,ambienteIds:['business'],originAmbiente:'business',createdAt:now,updatedAt:now}));[['business','planejamento do negócio','estrategia','business'],['studio','estúdio',null,'studio'],['comercial','campanhas','comercial','business'],['operacao','operação','operacao','business']].forEach(([suffix,label,area,ambiente])=>{const id='client_'+seed.id+'_'+suffix;tx.create(db().doc(`${ROOT}/pulso_sessions/${id}`),{id,label,profileId:seed.id,areaId:area?'client_'+seed.id+'_'+area:null,ambienteIds:[ambiente],originAmbiente:ambiente,isDefault:true,archived:false,openclawSessionKey:'agent:main:pulso:'+id,runtimeStatus:'pending',fallbackAllowed:false,createdAt:now,updatedAt:now});});});}};
 // Provisioning is immutable bootstrap, not editable profile data. Coalesce concurrent
 // calls and retain only success; a failed attempt remains retryable. Profile reads
 // and revision checks always go to the canonical store.
 const ensure=()=>{if(!ensurePromise)ensurePromise=provision().catch(error=>{ensurePromise=undefined;throw error;});return ensurePromise;};
 const handle=async(req,res,pathname)=>{
  if(pathname.replace(/\/$/,'')!=='/api/pulso/client-profiles')return false;
  const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
  try{
   if(req.method!=='POST')throw Object.assign(Error('método inválido'),{status:405});
   const user=await principal(req);let raw='';for await(const c of req){raw+=c;if(Buffer.byteLength(raw)>256000)throw Error('configuração acima do limite');}
   const input=JSON.parse(raw||'{}'),originalAction=input.action,owner=isOwner(user);if(owner)await ensure();if(normalizeEmail(user.email)===NATI_EMAIL)await ensurePersonal(user);
   const pref=db().doc(`${ROOT}/pulso_meta/client_profile_${user.uid}`);
   if(input.action==='acceptAccess'){
    if(owner)throw Error('a conta titular não precisa aceitar acesso');
    const email=normalizeEmail(user.email),profileId=input.profileId,id=invitationId(email,profileId),inviteRef=db().doc(`${ROOT}/pulso_client_access_invites/${id}`),memberRef=db().doc(`${ROOT}/pulso_client_memberships/${membershipId(user.uid,profileId)}`),teamRef=db().doc(`${ROOT}/pulso_sessions/client_${profileId}_team`);
    await db().runTransaction(async tx=>{const invite=(await tx.get(inviteRef)).data(),current=await tx.get(memberRef),team=await tx.get(teamRef);if(!invite||normalizeEmail(invite.email)!==email||invite.profileId!==profileId||invite.status!=='pending')throw Object.assign(Error('nenhum acesso pendente para esta conta'),{status:403});const role=accessRole(invite.role),subjectId=accessSubjectId(invite.subjectId);if(current.exists&&!validateMembership(current.data(),user,profileId))throw Object.assign(Error('membership canônica em conflito'),{status:409});const now=new Date(),record={schema:1,uid:user.uid,email,subjectId,profileId,role,status:'active',revision:(current.exists?current.data().revision:0)+1,invitationId:id,updatedAt:now,createdAt:current.exists?current.data().createdAt:now};tx.set(memberRef,record);tx.update(inviteRef,{status:'active',acceptedUid:user.uid,revision:invite.revision+1,updatedAt:now});if(!team.exists)tx.create(teamRef,{id:`client_${profileId}_team`,label:'equipe',profileId,sharedWithMembers:true,ambienteIds:['business'],originAmbiente:'business',isDefault:false,archived:false,openclawSessionKey:null,runtimeStatus:'blocked_pending_isolation',fallbackAllowed:false,createdAt:now,updatedAt:now});});
    input.action='read';
   }
   if(['accessList','accessUpsert','accessCancel','accessRevoke'].includes(input.action)){
    if(!owner)throw Object.assign(Error('somente a conta titular gerencia acessos'),{status:403});
    if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('perfil não disponível');
    if(input.action==='accessUpsert'){
     const id=invitationId(input.email,input.profileId),ref=db().doc(`${ROOT}/pulso_client_access_invites/${id}`),teamRef=db().doc(`${ROOT}/pulso_sessions/client_${input.profileId}_team`);
     await db().runTransaction(async tx=>{
      const old=await tx.get(ref),prior=old.exists?old.data():null,next=normalizeInvitation(input,prior),now=new Date(),status=prior?.status==='active'?'active':'pending';
      const memberRef=prior?.acceptedUid?db().doc(`${ROOT}/pulso_client_memberships/${membershipId(prior.acceptedUid,input.profileId)}`):null;
      const [member,team]=await Promise.all([memberRef?tx.get(memberRef):Promise.resolve(null),tx.get(teamRef)]);
      if(member&&(!member.exists||member.data().invitationId!==id))throw Object.assign(Error('membership ativa em conflito'),{status:409});
      if(team.exists&&(team.data().profileId!==input.profileId||team.data().sharedWithMembers!==true||team.data().openclawSessionKey!==null))throw Object.assign(Error('contexto de equipe em conflito'),{status:409});
      tx.set(ref,{...next,status,acceptedUid:prior?.acceptedUid||null,updatedAt:now,createdAt:prior?.createdAt||now});
      if(memberRef&&member)tx.update(memberRef,{role:next.role,subjectId:next.subjectId,status:'active',revision:member.data().revision+1,updatedAt:now});
      if(!team.exists)tx.create(teamRef,{id:`client_${input.profileId}_team`,label:'equipe',profileId:input.profileId,sharedWithMembers:true,ambienteIds:['business','studio'],originAmbiente:'business',isDefault:false,archived:false,openclawSessionKey:null,runtimeStatus:'blocked_pending_isolation',fallbackAllowed:false,createdAt:now,updatedAt:now});
     });
    }
    if(input.action==='accessRevoke'){
     if(typeof input.membershipId!=='string'||!input.membershipId.endsWith(`__${input.profileId}`))throw Error('membership inválida');const ref=db().doc(`${ROOT}/pulso_client_memberships/${input.membershipId}`);await db().runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists||old.data().profileId!==input.profileId)throw Error('membership não encontrada');if(old.data().revision!==input.revision)throw Object.assign(Error('o acesso mudou · recarregue antes de revogar'),{status:409});const inviteRef=db().doc(`${ROOT}/pulso_client_access_invites/${old.data().invitationId}`),invite=await tx.get(inviteRef),now=new Date();tx.update(ref,{status:'revoked',revision:old.data().revision+1,updatedAt:now});if(invite.exists)tx.update(inviteRef,{status:'revoked',revision:invite.data().revision+1,updatedAt:now});});
    }
    if(input.action==='accessCancel'){
     if(typeof input.invitationId!=='string'||input.invitationId.length!==64)throw Error('convite inválido');const ref=db().doc(`${ROOT}/pulso_client_access_invites/${input.invitationId}`);await db().runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists||old.data().profileId!==input.profileId)throw Error('convite não encontrado');if(old.data().status!=='pending')throw Object.assign(Error('somente convite pendente pode ser cancelado'),{status:409});if(old.data().revision!==input.revision)throw Object.assign(Error('o convite mudou · recarregue antes de cancelar'),{status:409});tx.update(ref,{status:'revoked',revision:old.data().revision+1,updatedAt:new Date()});});
    }
    const invites=await db().collection(`${ROOT}/pulso_client_access_invites`).where('profileId','==',input.profileId).get(),members=await db().collection(`${ROOT}/pulso_client_memberships`).where('profileId','==',input.profileId).get();
    send(200,{profileId:input.profileId,invites:invites.docs.map(d=>d.data()),members:members.docs.map(d=>({...d.data(),id:d.id}))});return true;
   }
   if(input.action==='modelAccounts'){
    if(!owner)throw Object.assign(Error('contas e modelos pertencem à conta titular'),{status:403});if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('perfil não disponível');const profile=await get(input.profileId),catalog=(await db().doc(`${ROOT}/pulso_sessions/meta_model_catalog`).get()).data()||{models:[],providers:[]};send(200,{profileId:profile.id,revision:profile.revision,modelBindings:profile.modelBindings||[],catalog});return true;
   }
   if(input.action==='saveModelBindings'){
    if(!owner)throw Object.assign(Error('contas e modelos pertencem à conta titular'),{status:403});if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('perfil não disponível');const ref=db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}`);await db().runTransaction(async tx=>{const old=(await tx.get(ref)).data(),catalog=(await tx.get(db().doc(`${ROOT}/pulso_sessions/meta_model_catalog`))).data()||{models:[],providers:[]};if(old.revision!==input.revision)throw Error('o perfil mudou · recarregue antes de associar');const modelBindings=validateModelBindings(input.modelBindings,catalog);tx.set(db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}/revisions/${old.revision}`),{...old,recordedAt:new Date()});tx.update(ref,{modelBindings,revision:old.revision+1,updatedAt:new Date()});tx.set(db().doc(`${ROOT}/pulso_sessions/meta_model_catalog_${input.profileId}`),projectModelCatalog(catalog,input.profileId,modelBindings));});input.action='read';
   }
   if(input.action==='appendSources'){
    if(!owner)throw Object.assign(Error('fontes do negócio exigem a conta titular'),{status:403});if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('perfil não disponível');const ref=db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}`);await db().runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(old.revision!==input.revision)throw Error('o perfil mudou · recarregue antes de vincular fontes');const sources=appendSources(old,input.sources);if(sources.length===old.sources.length)return;tx.set(db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}/revisions/${old.revision}`),{...old,recordedAt:new Date()});tx.update(ref,{sources,revision:old.revision+1,updatedAt:new Date()});});input.action='read';
   }
   if(input.action==='history'){
    if(!owner)throw Object.assign(Error('histórico de configuração exige a conta titular'),{status:403});if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('histórico deste perfil não disponível');const rows=await db().collection(`${ROOT}/pulso_client_profiles/${input.profileId}/revisions`).orderBy('revision','desc').limit(8).get();send(200,{revisions:rows.docs.map(d=>d.data())});return true;
   }
   const profiles=await allowedProfiles(user);
   if(input.action==='select'){
    if(!profiles.some(p=>p.id===input.profileId))throw Object.assign(Error('perfil não autorizado para esta conta'),{status:403});await pref.set({profileId:input.profileId,updatedAt:new Date()},{merge:true});
   }else if(input.action==='save'){
    if(!owner)throw Object.assign(Error('configuração do negócio exige a conta titular'),{status:403});if(!CLIENTS.some(p=>p.id===input.profileId))throw Error('configuração deste perfil ainda não editável');const patch=validatePatch(input),ref=db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}`);await db().runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(old.revision!==input.revision)throw Error('o perfil mudou em outra janela · recarregue antes de salvar');if(input.businessDna!==undefined){patch.businessDna=validateDna(input.businessDna,old);patch.setup=projectLegacySetup({...old,...patch},patch.businessDna);}else if(old.businessDna){patch.businessDna=reconcileLegacyPatch(old,patch);}const snapshot=db().doc(`${ROOT}/pulso_client_profiles/${input.profileId}/revisions/${old.revision}`);tx.set(snapshot,{...old,recordedAt:new Date()});tx.update(ref,{...patch,revision:old.revision+1,updatedAt:new Date()});});
   }else if(input.action!=='read')throw Error('ação inválida');
   const currentProfiles=originalAction==='read'||originalAction==='select'?profiles:await allowedProfiles(user);if(!currentProfiles.length)throw Object.assign(Error('nenhum perfil autorizado para esta conta'),{status:403});const saved=await pref.get(),selected=currentProfiles.some(p=>p.id===saved.data()?.profileId)?saved.data().profileId:currentProfiles[0].id,personal=selected==='nati',selectedProfile=currentProfiles.find(p=>p.id===selected),selectedAccess=personal?personalProfileAccess(user,{...selectedProfile,primaryUid:(await get('nati')).primaryUid},OWNER_EMAIL):owner?{subjectId:'fe',role:'owner'}:await membership(user,selected),trustedIdentity=owner||personal?null:require('./trusted-member-pilot.cjs').trustedPilotIdentity(user,selectedAccess,selected),identity={...(trustedIdentity?{name:trustedIdentity.name}:personal?{name:selectedAccess.name}:{}),uid:user.uid,email:normalizeEmail(user.email),subjectId:selectedAccess.subjectId,businessProfileId:selected,role:selectedAccess.role,productControlAllowed:isProductController(user,selected,OWNER_EMAIL)};send(200,{profiles:currentProfiles,selected,identity,canManageAccess:owner&&!personal});
  }catch(e){const failure=clientProfileError(e);send(failure.status,{error:failure.message});}
  return true;
 };
 const session=async(id,profile=null)=>{
  if(profile?.kind==='personal'){
   const [privateDoc,sharedDoc]=await Promise.all([db().doc(`${ROOT}/pulso_client_profiles/${profile.id}/pulso_sessions/${id}`).get(),db().doc(`${ROOT}/pulso_sessions/${id}`).get()]);
   const own=privateDoc.exists&&privateDoc.data().profileId===profile.id&&privateDoc.data().personalScope===true&&privateDoc.data().personalOwnerUid===profile.primaryUid;
   const common=sharedDoc.exists&&sharedDoc.data().profileId==='fe'&&sharedDoc.data().sharedWithPersonalNati===true&&require('./personal-profile-scope.cjs').personalRecordScope(sharedDoc.data())==='shared-owner';
   if(own&&common)throw Object.assign(Error('contexto canônico em conflito'),{status:409});
   return own?privateDoc.data():common?sharedDoc.data():null;
  }
  const d=await db().doc(`${ROOT}/pulso_sessions/${id}`).get();return d.exists?d.data():null;
 };
 const resolveStorageAccess=async(access,s)=>access.profileId==='nati'&&s.profileId==='fe'&&s.sharedWithPersonalNati===true?{...access,dataOwnerUid:await ownerUid(),storageProfileId:'fe'}:{...access,storageProfileId:access.profileId};
 const linkProject=async(profileId,projectId)=>{const ref=db().doc(`${ROOT}/pulso_client_profiles/${profileId}`);await db().runTransaction(async tx=>{const p=(await tx.get(ref)).data();if(!p)throw Error('perfil não encontrado');if(!p.linkedProjectIds.includes(projectId))tx.update(ref,{linkedProjectIds:[...p.linkedProjectIds,projectId],revision:p.revision+1,updatedAt:new Date()});});};
 const projectBindings=async()=>{const snapshot=await db().collection(`${ROOT}/pulso_client_profiles`).get();return snapshot.docs.map(d=>d.data()).filter(p=>p.kind==='client'||p.kind==='personal').map(p=>({profileId:p.id,projectIds:Array.isArray(p.linkedProjectIds)?p.linkedProjectIds:[]}));};
 return {handle,get,verify:principal,authorize,authorizeProductControl,session,resolveStorageAccess,linkProject,projectBindings};
}
module.exports={createClientProfilesApi};
