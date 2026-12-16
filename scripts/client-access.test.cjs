const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {Readable}=require('node:stream');
const {SARA}=require('./client-profile-domain.cjs');
const {createClientProfilesApi}=require('./client-profiles-api.cjs');
const {createClientProfileBoundary}=require('./client-profile-boundary.cjs');
const {createVerboDocumentsApi,COLLECTION}=require('./verbo-documents-api.cjs');
const {invitationId,membershipId,isProductController,deriveActorIdentity,normalizeInvitation,validateMembership,hasCapability}=require('./client-access-domain.cjs');

function request(body,profile='sara',token='member-token'){
 const req=Readable.from([Buffer.from(JSON.stringify(body))]);
 Object.assign(req,{url:'/api/pulso/client-profiles',method:'POST',headers:{authorization:`Bearer ${token}`,'x-pulso-client-profile':profile},socket:{}});
 return req;
}
function response(){return{status:0,body:'',writeHead(status){this.status=status;},end(body=''){this.body=body;}};}
function mockDb(seed={}){
 const docs=new Map(Object.entries(seed));
 const snapshot=path=>({exists:docs.has(path),data:()=>docs.get(path)});
 const ref=path=>({path,get:async()=>snapshot(path),set:async data=>docs.set(path,{...docs.get(path),...data})});
 const rows=path=>[...docs.entries()].filter(([key])=>key.startsWith(path+'/')&&key.slice(path.length+1).split('/').length===1).map(([key,row])=>({id:key.slice(path.length+1),data:()=>row}));
 const query=path=>({where(field,op,value){assert.equal(op,'==');return{get:async()=>({docs:rows(path).filter(doc=>doc.data()[field]===value)})};},get:async()=>({docs:rows(path)})});
 const transaction={get:async target=>snapshot(target.path),set:(target,data)=>docs.set(target.path,data),update:(target,data)=>{if(!docs.has(target.path))throw Error('missing');docs.set(target.path,{...docs.get(target.path),...data});},create:(target,data)=>{if(docs.has(target.path))throw Error('exists');docs.set(target.path,data);}};
 return{docs,doc:ref,collection:query,runTransaction:async fn=>fn(transaction)};
}

test('membership requires the exact verified email and active status',()=>{
 const principal={uid:'uid-sara',email:'SaraPerondi9@gmail.com'};
 const active={schema:1,uid:'uid-sara',email:'saraperondi9@gmail.com',subjectId:'sara-perondi',profileId:'sara',role:'editor',status:'active'};
 assert.equal(validateMembership(active,principal,'sara').profileId,'sara');
 assert.equal(hasCapability(active,'content:write'),true);
 assert.equal(hasCapability({...active,status:'revoked'},'content:read'),false);
 assert.equal(validateMembership(active,{...principal,email:'escoladasvisionarias@gmail.com'},'sara'),null);
});

test('alternate Sara email is a distinct explicit invitation, never an automatic third grant',()=>{
 const primary=normalizeInvitation({email:'saraperondi9@gmail.com',profileId:'sara',subjectId:'sara-perondi',role:'editor',revision:0});
 const alternate=normalizeInvitation({email:'escoladasvisionarias@gmail.com',profileId:'sara',subjectId:'sara-perondi',role:'editor',revision:0});
 assert.notEqual(primary.id,alternate.id);
 assert.equal(primary.subjectId,alternate.subjectId);
 assert.throws(()=>normalizeInvitation({...primary,revision:0},primary),/mudou/);
});

test('product control requires verified Fe identity and effective profile fe',async()=>{
 const owner={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true};
 assert.equal(isProductController(owner,'fe',owner.email),true);
 assert.equal(isProductController(owner,'sara',owner.email),false);
 assert.equal(isProductController({uid:'uid-gabi',email:'almeidagabriela98@gmail.com',email_verified:true},'fe',owner.email),false);
 assert.equal(isProductController({...owner,email_verified:false},'fe',owner.email),false);
 const ownerApi=createClientProfilesApi({db:mockDb(),ownerUid:'uid-fe',verify:async()=>owner});
 await assert.rejects(()=>ownerApi.authorizeProductControl(request({},'sara','owner-token'),'sara'),error=>error.status===403);
 assert.deepEqual(await ownerApi.authorizeProductControl(request({},'fe','owner-token'),'fe'),{uid:'uid-fe',email:owner.email,subjectId:'fe',effectiveProfileId:'fe'});
 const gabiApi=createClientProfilesApi({db:mockDb(),ownerUid:'uid-fe',verify:async()=>({uid:'uid-gabi',email:'almeidagabriela98@gmail.com',email_verified:true})});
 await assert.rejects(()=>gabiApi.authorizeProductControl(request({},'fe','gabi-token'),'fe'),error=>error.status===403);
});

test('speaking identity is derived from verified login and canonical membership',()=>{
 const principal={uid:'uid-gabi',email:'almeidagabriela98@gmail.com',email_verified:true};
 const access={schema:1,uid:'uid-gabi',email:principal.email,subjectId:'gabi-almeida',profileId:'sara',role:'viewer',status:'active'};
 assert.deepEqual(deriveActorIdentity(principal,access,'sara'),{uid:principal.uid,email:principal.email,subjectId:'gabi-almeida',businessProfileId:'sara',role:'viewer'});
 assert.throws(()=>deriveActorIdentity(principal,access,'fe'),/não correspondem/);
 assert.throws(()=>deriveActorIdentity({...principal,uid:'uid-sara'},access,'sara'),/não correspondem/);
});

test('verified invite acceptance creates one canonical membership and a new empty team session',async()=>{
 const email='saraperondi9@gmail.com',uid='uid-sara',profileId='sara',invite=normalizeInvitation({email,profileId,subjectId:'sara-perondi',role:'editor',revision:0});
 const db=mockDb({
  [`workspaces/felipe_dutra/pulso_client_profiles/${profileId}`]:{...SARA,modelBindings:[{provider:'private',authProfileId:'fe',modelIds:['secret']}],sources:[{label:'private',url:'https://example.com/private'}]},
  [`workspaces/felipe_dutra/pulso_client_access_invites/${invite.id}`]:invite,
 });
 const api=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>({uid,email,email_verified:true})});
 const out=response();await api.handle(request({action:'acceptAccess',profileId}),out,'/api/pulso/client-profiles');
 assert.equal(out.status,200);const body=JSON.parse(out.body);assert.deepEqual(body.profiles.map(p=>p.id),['sara']);
 assert.deepEqual(body.identity,{name:'Sara Perondi',uid,email,subjectId:'sara-perondi',businessProfileId:'sara',role:'editor',productControlAllowed:false});
 assert.deepEqual(body.profiles[0].modelBindings,[]);assert.deepEqual(body.profiles[0].sources,[]);assert.deepEqual(body.profiles[0].linkedContextIds,[]);assert.deepEqual(body.profiles[0].contextIds,['client_sara_team']);assert.equal(body.profiles[0].runtimeAccess,'trusted-pilot');assert.equal(body.profiles[0].trustedPilot,true);
 const member=db.docs.get(`workspaces/felipe_dutra/pulso_client_memberships/${membershipId(uid,profileId)}`);assert.equal(member.email,email);assert.equal(member.status,'active');assert.equal(member.role,'editor');
 const team=db.docs.get('workspaces/felipe_dutra/pulso_sessions/client_sara_team');assert.equal(team.sharedWithMembers,true);assert.equal(team.openclawSessionKey,null);assert.equal(team.runtimeStatus,'blocked_pending_isolation');
});

test('uninvited and revoked users receive no profile',async()=>{
 for(const status of ['missing','revoked']){
  const uid=`uid-${status}`,email=`${status}@example.com`,seed={
   'workspaces/felipe_dutra/pulso_client_profiles/sara':SARA,
  };
  if(status==='revoked')seed[`workspaces/felipe_dutra/pulso_client_memberships/${membershipId(uid,'sara')}`]={schema:1,uid,email,subjectId:'sara-person',profileId:'sara',role:'viewer',status:'revoked'};
  const api=createClientProfilesApi({db:mockDb(seed),ownerUid:'uid-fe',verify:async()=>({uid,email,email_verified:true})}),out=response();await api.handle(request({action:'read'}),out,'/api/pulso/client-profiles');assert.equal(out.status,403);assert.match(out.body,/nenhum perfil autorizado/);
 }
});

test('boundary allows only shared context and role capability for team members',async()=>{
 const access=role=>({schema:1,uid:'uid-member',email:'member@example.com',profileId:'sara',role,status:'active',dataOwnerUid:'uid-fe'});
 const profiles={get:async()=>SARA,authorize:async(req,profileId,capability)=>{const row=access(req.headers['x-test-role']||'editor');if(profileId!=='sara'||!hasCapability(row,capability))throw Object.assign(Error('negado'),{status:403});return row;}};
 const session=async id=>id==='client_sara_team'?{profileId:'sara',sharedWithMembers:true}:id==='client_sara_business'?{profileId:'sara',sharedWithMembers:false}:null;
 const guard=createClientProfileBoundary({profiles,session});
 const accepted=request({action:'readShared',contextId:'client_sara_team'});accepted.url='/api/pulso/verbo-documents';const ok=await guard(accepted,response(),'/api/pulso/verbo-documents');assert.equal(ok.pulsoAccess.dataOwnerUid,'uid-fe');
 const old=request({action:'read',contextId:'client_sara_business'});old.url='/api/pulso/verbo-documents';const oldOut=response();assert.equal(await guard(old,oldOut,'/api/pulso/verbo-documents'),null);assert.equal(oldOut.status,403);
 const viewer=request({action:'readShared',contextId:'client_sara_team'});viewer.url='/api/pulso/verbo-documents';viewer.headers['x-test-role']='viewer';assert.equal((await guard(viewer,response(),'/api/pulso/verbo-documents')).pulsoAccess.role,'viewer');
 const memberWrite=request({action:'saveDocument',contextId:'client_sara_team'});memberWrite.url='/api/pulso/verbo-documents';assert.equal((await guard(memberWrite,response(),'/api/pulso/verbo-documents')).pulsoAccess.role,'editor');
 const viewerWrite=request({action:'saveDocument',contextId:'client_sara_team'});viewerWrite.url='/api/pulso/verbo-documents';viewerWrite.headers['x-test-role']='viewer';const writeOut=response();assert.equal(await guard(viewerWrite,writeOut,'/api/pulso/verbo-documents'),null);assert.equal(writeOut.status,403);
 const eixoWrite=request({action:'saveTask',contextId:'client_sara_team'});eixoWrite.url='/api/pulso/eixo';const eixoOut=response();assert.equal(await guard(eixoWrite,eixoOut,'/api/pulso/eixo'),null);assert.equal(eixoOut.status,403);
 const runtime=request({contextId:'client_sara_team'});runtime.url='/api/pulso/presence/knowledge';const runtimeOut=response();assert.equal(await guard(runtime,runtimeOut,'/api/pulso/presence/knowledge'),null);assert.equal(runtimeOut.status,403);
});

test('owner access update is transactional, propagates role and revokes membership plus invitation',async()=>{
 const db=mockDb(),owner={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true},api=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>owner});
 const ownerRequest=input=>request(input,'sara','owner-token');
 let out=response();await api.handle(ownerRequest({action:'accessUpsert',profileId:'sara',email:'member@example.com',subjectId:'sara-operator',role:'editor',revision:0}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);
 const invite=JSON.parse(out.body).invites[0],memberUid='uid-member',memberEmail='member@example.com',memberApi=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>({uid:memberUid,email:memberEmail,email_verified:true})});out=response();await memberApi.handle(request({action:'acceptAccess',profileId:'sara'}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);
 const currentInvite=db.docs.get(`workspaces/felipe_dutra/pulso_client_access_invites/${invite.id}`);out=response();await api.handle(ownerRequest({action:'accessUpsert',profileId:'sara',email:memberEmail,subjectId:'sara-operator',role:'viewer',revision:currentInvite.revision}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);const memberId=membershipId(memberUid,'sara'),member=db.docs.get(`workspaces/felipe_dutra/pulso_client_memberships/${memberId}`);assert.equal(member.role,'viewer');assert.equal(member.revision,2);
 const conflict=response();await api.handle(ownerRequest({action:'accessUpsert',profileId:'sara',email:memberEmail,subjectId:'sara-operator',role:'editor',revision:invite.revision}),conflict,'/api/pulso/client-profiles');assert.equal(conflict.status,409);
 const revoked=response();await api.handle(ownerRequest({action:'accessRevoke',profileId:'sara',membershipId:memberId,revision:member.revision}),revoked,'/api/pulso/client-profiles');assert.equal(revoked.status,200);assert.equal(db.docs.get(`workspaces/felipe_dutra/pulso_client_memberships/${memberId}`).status,'revoked');assert.equal(db.docs.get(`workspaces/felipe_dutra/pulso_client_access_invites/${invitationId(memberEmail,'sara')}`).status,'revoked');
});

test('owner cancels a pending invitation by revision without deleting it',async()=>{
 const db=mockDb(),owner={uid:'uid-fe',email:'felipemachadodutra@gmail.com',email_verified:true},api=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>owner});
 const ownerRequest=input=>request(input,'sara','owner-token');
 let out=response();await api.handle(ownerRequest({action:'accessUpsert',profileId:'sara',email:'pending@example.com',subjectId:'sara-pending',role:'viewer',revision:0}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);
 const pending=JSON.parse(out.body).invites[0];out=response();await api.handle(ownerRequest({action:'accessCancel',profileId:'sara',invitationId:pending.id,revision:pending.revision}),out,'/api/pulso/client-profiles');assert.equal(out.status,200);
 const cancelled=db.docs.get(`workspaces/felipe_dutra/pulso_client_access_invites/${pending.id}`);assert.equal(cancelled.status,'revoked');assert.equal(cancelled.revision,pending.revision+1);
 const memberApi=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>({uid:'uid-pending',email:'pending@example.com',email_verified:true})}),denied=response();await memberApi.handle(request({action:'acceptAccess',profileId:'sara'}),denied,'/api/pulso/client-profiles');assert.equal(denied.status,403);
});

test('VERBO shares exact canonical documents read-only without cloning a team book',async()=>{
 const owner='uid-fe',sourceContext='trabalho_sara-perondi',teamContext='client_sara_team',book={schema:1,stamp:'source-stamp',folders:[{id:'campaign',name:'campanha'}],projects:[{id:'email-1',folderId:'campaign',title:'e-mail 1',brief:'brief',parts:[{id:'email-1-text',title:'documento',text:'texto canônico'}],fragments:[],versions:[],revision:4}]},sourcePath=COLLECTION+'/'+encodeURIComponent(JSON.stringify([owner,sourceContext])),db=mockDb({[sourcePath]:{book:JSON.stringify(book)}}),api=createVerboDocumentsApi({db});
 const receipt=await api.shareDocument(owner,{profileId:'sara',contextId:teamContext,sourceContextId:sourceContext,documentId:'email-1',revision:4});assert.equal(receipt.documentRevision,4);
 const shared=await api.readShared(owner,'sara',teamContext);assert.equal(shared.items[0].parts[0].text,'texto canônico');assert.equal(shared.items[0].status,'shared-read-only');assert.equal(db.docs.has(COLLECTION+'/'+encodeURIComponent(JSON.stringify([owner,teamContext]))),false);
 db.docs.set(sourcePath,{book:JSON.stringify({...book,projects:[{...book.projects[0],revision:5}]})});const stale=await api.readShared(owner,'sara',teamContext);assert.equal(stale.items[0].status,'stale');assert.equal('parts' in stale.items[0],false);
});

test('rules keep authority server-managed and exclude legacy unshared context',()=>{
 const firestore=fs.readFileSync('firestore.rules','utf8'),storage=fs.readFileSync('storage.rules','utf8');
 for(const collection of ['pulso_operator_approvals','pulso_operator_runtime','pulso_operator_automations','pulso_operator_commands','pulso_client_access_invites','pulso_client_memberships','pulso_client_profiles','pulso_sessions','pulso_areas','pulso_verbo_arca','pulso_requests','pulso_context_states'])assert.match(firestore,new RegExp(`"${collection}"`));
 assert.match(firestore,/sharedWithMembers == true/);assert.match(firestore,/Members receive a sanitized projection from the API/);assert.match(firestore,/function canReadSharedConversation/);assert.match(firestore,/canReadSharedPersonalEnvironment\(resource.data\).*canReadSharedConversation\(resource.data\)/);assert.match(firestore,/allow delete: if ownerGlobalRecord\(resource.data\)/);assert.match(firestore,/function ownsPersonalProfile/);assert.match(firestore,/function sharedPersonalEnvironment/);assert.match(firestore,/hasOnly\(\["home", "out"\]\)/);assert.match(firestore,/match \/workspaces\/felipe_dutra\/pulso_client_profiles\/\{profileId\}[\s\S]*match \/pulso_sessions\/\{sessionId\}/);assert.match(firestore,/personalScope/);
 assert.match(firestore,/data\.profileId == "fe"/);assert.match(firestore,/data\.requestedBy == request\.auth\.uid/);assert.match(firestore,/data\.actor\.email == request\.auth\.token\.email/);
 assert.match(firestore,/decisionRequest\.effectiveProfileId == "fe"/);assert.match(firestore,/request\.resource\.data\.effectiveProfileId == "fe"/);
 assert.match(storage,/contextShared\(contextId\)/);assert.match(storage,/sharedWithMembers == true/);
 assert.match(fs.readFileSync('src/apps/pulso/services/memberQuery.ts','utf8'),/profile.access==='member-pilot'.*sharedWithMembers/s);assert.match(fs.readFileSync('src/apps/pulso/services/firestorePaths.ts','utf8'),/conversationBase=.*kind==='personal'.*scopedBase/s);
 assert.doesNotMatch(firestore,/allow read, write: if request\.auth != null/);assert.doesNotMatch(storage,/allow read: if request\.auth != null/);
});

test('team editor persists under canonical business owner with server-derived human authorship',async()=>{
 const {createVerboDocumentsApi,COLLECTION}=require('./verbo-documents-api.cjs');
 const uid='uid-gabi',email='almeidagabriela98@gmail.com',principal={uid,email,email_verified:true};
 const contextId='client_sara_team';const db=mockDb({
  'workspaces/felipe_dutra/pulso_client_profiles/sara':SARA,
  ['workspaces/felipe_dutra/pulso_client_memberships/'+membershipId(uid,'sara')]:{schema:1,uid,email,subjectId:'gabriela-frinhani',profileId:'sara',role:'editor',status:'active'},
  ['workspaces/felipe_dutra/pulso_sessions/'+contextId]:{profileId:'sara',sharedWithMembers:true},
 });
 const profiles=createClientProfilesApi({db,ownerUid:'uid-fe',verify:async()=>principal}),guard=createClientProfileBoundary({profiles,session:profiles.session}),verbo=createVerboDocumentsApi({db,verify:async()=>principal});
 const input={action:'saveDocument',contextId,requestId:'gabi-draft-1',documentId:'team-draft-1',folderId:'equipe',folderName:'equipe',title:'rascunho',text:'conteúdo de teste',brief:'',source:'agent',expectedStamp:'',expectedRevision:null,actor:{uid:'uid-fe',email:'felipemachadodutra@gmail.com'},requestedBy:'fe'};
 const req=request(input);req.url='/api/pulso/verbo-documents';const out=response(),scoped=await guard(req,out,req.url);assert.ok(scoped);await verbo.handle(scoped,out,req.url);assert.equal(out.status,200);
 const receipt=JSON.parse(out.body);assert.equal(receipt.owner,'uid-fe');assert.equal(receipt.actor.uid,uid);assert.equal(receipt.actor.subjectId,'gabriela-frinhani');
 const canonical=db.docs.get(COLLECTION+'/'+encodeURIComponent(JSON.stringify(['uid-fe',contextId])));const document=JSON.parse(canonical.book).projects[0];assert.equal(document.provenance.actor.uid,uid);assert.equal(document.provenance.source,'member-editor');
 assert.equal(db.docs.has(COLLECTION+'/'+encodeURIComponent(JSON.stringify([uid,contextId]))),false);
 const old=request({...input,contextId:'client_sara_business'});old.url=req.url;const blocked=response();assert.equal(await guard(old,blocked,old.url),null);assert.equal(blocked.status,403);
});
