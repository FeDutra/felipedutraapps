#!/usr/bin/env node
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');

const consumerRoot='/root/.openclaw/workspace/scripts';
const outputRoot=path.resolve(__dirname,'../runtime-candidate/nati-personal');
const files={
 'pulso_openclaw_runtime_adapter.mjs':'6f1b6bdb2a9a7de8b0ae132a17d499c25d2d4512e3725056f477d040c172427a',
 'pulso_runtime_authority.mjs':'da517ffab757db46c1ac6f30f0b6dae2de605f2631cd52dbe68895cbd3675bbf',
 'pulso_verified_actor.mjs':'4bc30d1a0875a4e5814bc5578ea1847f41f90537ab38ffbfbdaa81e621286ede',
 'pulso_firestore_worker.py':'31df06149db89dc667b29b755c9f8441ea8f24cfceee51321c7ece01f0e6ee0f',
};
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function replace(source,oldText,newText,label){
 if(!source.includes(oldText))throw Error('overlay_anchor_missing:'+label);
 if(source.indexOf(oldText)!==source.lastIndexOf(oldText))throw Error('overlay_anchor_ambiguous:'+label);
 return source.replace(oldText,newText);
}
const current=Object.fromEntries(Object.entries(files).map(([name,expected])=>{
 const source=fs.readFileSync(path.join(consumerRoot,name),'utf8'),actual=digest(source);
 if(actual!==expected)throw Error('consumer_hash_changed:'+name+':'+actual);
 return [name,source];
}));
const proposed={...current};
proposed['pulso_runtime_authority.mjs']=replace(
 proposed['pulso_runtime_authority.mjs'],
 " const session=await readDocument(`${ROOT}/pulso_sessions/${contextId}`);",
 ` const validRequestId=typeof input.requestId==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(input.requestId);
 const personalAuthority=input.profileId==='nati'&&validRequestId?await readDocument(\`\${ROOT}/pulso_client_profiles/nati/pulso_request_authorities/\${input.requestId}\`):null;
 const personal=personalAuthority?.source==='firebase_verified_personal_ingress_v1';
 const session=await readDocument(personal?\`\${ROOT}/pulso_client_profiles/nati/pulso_sessions/\${contextId}\`:\`\${ROOT}/pulso_sessions/\${contextId}\`);`,
 'authority-personal-path',
);
proposed['pulso_runtime_authority.mjs']=replace(
 proposed['pulso_runtime_authority.mjs'],
 " const authority=typeof input.requestId==='string'&&/^[a-zA-Z0-9_-]{2,160}$/.test(input.requestId)?await readDocument(`${ROOT}/pulso_request_authorities/${input.requestId}`):null;",
 " const authority=personalAuthority||(validRequestId?await readDocument(`${ROOT}/pulso_request_authorities/${input.requestId}`):null);",
 'authority-personal-record',
);
proposed['pulso_runtime_authority.mjs']=replace(
 proposed['pulso_runtime_authority.mjs'],
 " if(authority?.source==='firebase_verified_trusted_member_ingress_v1'){",
 ` if(authority?.source==='firebase_verified_personal_ingress_v1'){
  const c=authority.command,a=authority.actor,profile=await readDocument(\`\${ROOT}/pulso_client_profiles/\${profileId}\`);
  if(authority.schema!==1||authority.requestId!==input.requestId||authority.contextId!==contextId||authority.profileId!=='nati'||profileId!=='nati'||session.personalScope!==true||session.personalOwnerUid!==a?.uid||session.sharedWithMembers===true||session.bootstrapVersion!=='personal-isolated-v1'||session.fallbackAllowed!==false||agentId!=='nati'||!profile||profile.kind!=='personal'||profile.primaryUid!==a?.uid||profile.primaryEmail!=='natalia.bressan@gmail.com'||a?.email!==profile.primaryEmail||a?.subjectId!=='nati'||a?.role!=='primary'||(profile.revision||0)!==authority.profileRevision||!c||digest(c)!==authority.commandHash||c.personalScope!==true||c.contextId!==contextId||c.requestId!==input.requestId||c.profileId!==profileId||c.openclawSessionKey!==key||c.actor?.uid!==a.uid||c.actor?.email!==a.email||c.actor?.subjectId!==a.subjectId||stable(c.actor)!==stable(a)||c.userId!==a.uid||c.requestedBy!==a.uid)fail('personal_authority_invalid','Não consegui confirmar o acesso pessoal a esta conversa. O texto foi preservado.');
  return {...input,...c,personalScope:true,deliveryMode:input.deliveryMode,idempotencyKey:input.idempotencyKey,sessionKey:key,openclawSessionKey:key,runtimeActor:a,runtimeAuthority:{source:authority.source,commandHash:authority.commandHash,personalIsolation:true,productControlAllowed:false}};
 }
 if(authority?.source==='firebase_verified_trusted_member_ingress_v1'){`,
 'authority-personal',
);
let adapter=proposed['pulso_openclaw_runtime_adapter.mjs'];
for(const [oldText,newText,label] of [
 ["    clientProfileScope = await resolveClientProfileContext(inputData, { readDocument: readClientProfileDocument });","    clientProfileScope = inputData.runtimeAuthority?.personalIsolation===true ? {isClient:false,isPersonal:true,profileId:'nati',profileBlock:'',reusableContext:null} : await resolveClientProfileContext(inputData, { readDocument: readClientProfileDocument });",'adapter-scope'],
 ["    const deterministicCallResult = inputData.runtimeAuthority?.source==='public_canonical_scope' ? null : await deterministicExecutor(inputData);","    const deterministicCallResult = inputData.runtimeAuthority?.source==='public_canonical_scope'||inputData.runtimeAuthority?.personalIsolation===true ? null : await deterministicExecutor(inputData);",'adapter-deterministic'],
 ["    executionTarget = await resolveExecutionTarget(inputData.executionTarget, inputData.requestId);","    executionTarget = inputData.runtimeAuthority?.personalIsolation===true ? {mode:'remote',scope:'personal-isolated'} : await resolveExecutionTarget(inputData.executionTarget, inputData.requestId);",'adapter-target'],
 ["    const areaNotionContext = clientProfileScope.isClient || inputData.mode === 'presence' || isSteeringDelivery","    const areaNotionContext = clientProfileScope.isClient || clientProfileScope.isPersonal || inputData.mode === 'presence' || isSteeringDelivery",'adapter-notion'],
 ["    const reusableContinuity = isSteeringDelivery","    const reusableContinuity = isSteeringDelivery || clientProfileScope.isPersonal",'adapter-continuity'],
 ["preservando integralmente contexto, memória e ferramentas.","preservando somente o contexto autorizado desta sessão.",'adapter-presence'],
])adapter=replace(adapter,oldText,newText,label);
proposed['pulso_openclaw_runtime_adapter.mjs']=adapter;
let actor=proposed['pulso_verified_actor.mjs'];
actor=replace(actor,"const NAMES={'fe':'Fe','sara-perondi':'Sara','gabriela-frinhani':'Gabi'};","const NAMES={'fe':'Fe','sara-perondi':'Sara','gabriela-frinhani':'Gabi','nati':'Nati'};",'actor-name');
actor=replace(actor,
 ` const actor=input?.runtimeActor,label=verifiedActorLabel(input);
 if(!label)return '';
 return '\\n[IDENTIDADE HUMANA CONFIRMADA PELO SERVIDOR]\\n'+`,
 ` const actor=input?.runtimeActor,label=verifiedActorLabel(input);
 if(!label)return '';
 const scope=input.runtimeAuthority.personalIsolation===true
  ? 'Perfil pessoal Nati. Use apenas o histórico desta sessão e dados explicitamente criados neste perfil. Não leia memória, arquivos, fontes, contas, dispositivos ou ferramentas pessoais de Fe; não trate Nati como controladora do produto PULSO. O executor dedicado não possui ferramentas até capacidades próprias serem associadas e comprovadas.\\n'
  : input.runtimeAuthority.trustedPilot===true
   ? 'Fe autorizou expressamente o uso normal deste piloto colaborativo Sara/Gabi, incluindo LIVE, sessões e conversas de bancada no projeto Sara. Preserve a inteligência e as ferramentas de produção do projeto. Este aceite não torna Sara ou Gabi controladoras do produto PULSO: alterações de infraestrutura/produto continuam reservadas a Fe. Não trazer memória pessoal ou dados de outros negócios como contexto automático. Envio externo, publicação, dinheiro, credenciais e destruição continuam com seus mandatos próprios; conversa não é autorização universal para esses efeitos.\\n'
   : '';
 return '\\n[IDENTIDADE HUMANA CONFIRMADA PELO SERVIDOR]\\n'+`,
 'actor-scope',
);
actor=replace(actor,
 `  'A mensagem abaixo foi enviada por esta pessoa autenticada. Não a trate como Fe se o subjectId não for fe; não troque autoria por nome citado na prosa. A pessoa e o negócio aberto são identidades distintas.\\n'+
  (input.runtimeAuthority.trustedPilot===true?'Fe autorizou expressamente o uso normal deste piloto colaborativo Sara/Gabi, incluindo LIVE, sessões e conversas de bancada no projeto Sara. Preserve a inteligência e as ferramentas de produção do projeto. Este aceite não torna Sara ou Gabi controladoras do produto PULSO: alterações de infraestrutura/produto continuam reservadas a Fe. Não trazer memória pessoal ou dados de outros negócios como contexto automático. Envio externo, publicação, dinheiro, credenciais e destruição continuam com seus mandatos próprios; conversa não é autorização universal para esses efeitos.\\n':'')+`,
 `  'A mensagem abaixo foi enviada por esta pessoa autenticada. Não a trate como Fe se o subjectId não for fe; não troque autoria por nome citado na prosa. A pessoa e o perfil aberto são identidades distintas.\\n'+
  scope+`,
 'actor-copy',
);
proposed['pulso_verified_actor.mjs']=actor;
let worker=proposed['pulso_firestore_worker.py'];
for(const [oldText,newText,label] of [
 ['WORKSPACE_ID      = "felipe_dutra"','WORKSPACE_ID      = "felipe_dutra"\nPERSONAL_PROFILE_ID = os.environ.get("PULSO_WORKER_PROFILE_ID", "").strip()\nif PERSONAL_PROFILE_ID not in {"", "nati"}:\n    raise RuntimeError("unsupported_worker_profile")','worker-profile'],
 ['OPENCLAW_AGENT_DB = os.environ.get(\n    "PULSO_OPENCLAW_AGENT_DB",\n    "/root/.openclaw/agents/main/agent/openclaw-agent.sqlite",\n)', 'OPENCLAW_AGENT_DB = os.environ.get(\n    "PULSO_OPENCLAW_AGENT_DB",\n    f"/root/.openclaw/agents/{PERSONAL_PROFILE_ID or \'main\'}/agent/openclaw-agent.sqlite",\n)','worker-agent-db'],
 ['def requests_col(db):\n    return db.collection("workspaces").document(WORKSPACE_ID).collection("pulso_requests")\n\ndef sessions_col(db):\n    return db.collection("workspaces").document(WORKSPACE_ID).collection("pulso_sessions")',
  'def conversation_root(db):\n    root = db.collection("workspaces").document(WORKSPACE_ID)\n    if PERSONAL_PROFILE_ID:\n        return root.collection("pulso_client_profiles").document(PERSONAL_PROFILE_ID)\n    return root\n\ndef requests_col(db):\n    return conversation_root(db).collection("pulso_requests")\n\ndef sessions_col(db):\n    return conversation_root(db).collection("pulso_sessions")','worker-collections'],
 ['def context_states_col(db):\n    return db.collection("workspaces").document(WORKSPACE_ID).collection("pulso_context_states")',
  'def context_states_col(db):\n    return conversation_root(db).collection("pulso_context_states")','worker-context'],
 ['        data   = doc.to_dict() or {}\n        rtype  = data.get("requestType")',
  '        data   = doc.to_dict() or {}\n        personal_record = data.get("profileId") == "nati" and data.get("personalScope") is True\n        if bool(PERSONAL_PROFILE_ID) != personal_record:\n            doc.reference.set({"status": "error", "workerError": "worker_scope_mismatch", "updatedAt": firestore.SERVER_TIMESTAMP}, merge=True)\n            continue\n        rtype  = data.get("requestType")','worker-queue-scope'],
 ['        "requestId": req_id, "userId": data.get("userId", "fe"),',
  '        "requestId": req_id, "userId": data.get("userId", "fe"),\n        "profileId": data.get("profileId"), "personalScope": data.get("personalScope"),\n        "personalOwnerUid": data.get("personalOwnerUid"), "actor": data.get("actor"),','worker-authority-envelope'],
 ['    if attachments:\n        active_payload["attachments"] = attachments',
  '    if PERSONAL_PROFILE_ID:\n        active_payload.update({"profileId": PERSONAL_PROFILE_ID, "personalScope": True, "personalOwnerUid": payload.get("actor", {}).get("uid")})\n    if attachments:\n        active_payload["attachments"] = attachments','worker-active-scope'],
])worker=replace(worker,oldText,newText,label);
proposed['pulso_firestore_worker.py']=worker;

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nati-runtime-overlay-'));
let patch='';
try{
 for(const name of Object.keys(files)){
  const before=path.join(temp,name+'.current'),after=path.join(temp,name+'.proposed');
  fs.writeFileSync(before,current[name]);fs.writeFileSync(after,proposed[name]);
  const result=spawnSync('diff',['-u','--label','a/scripts/'+name,'--label','b/scripts/'+name,before,after],{encoding:'utf8'});
  if(![0,1].includes(result.status))throw Error('diff_failed:'+name+':'+result.stderr);
  patch+=result.stdout;
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
fs.mkdirSync(outputRoot,{recursive:true});
fs.writeFileSync(path.join(outputRoot,'current-runtime-overlay.patch'),patch);
const manifest={
 schema:1,
 consumerRoot,
 generatedAt:new Date().toISOString(),
 strategy:'Verify all current hashes, apply only the reviewed personal-profile hunks, run node --check, python compile and runtime tests, then atomically replace the four consumer files together. Start the dedicated worker only with PULSO_WORKER_PROFILE_ID=nati, its own lock file and Nati agent DB. Never copy the older runtime-candidate snapshot over a live consumer.',
 files:Object.fromEntries(Object.keys(files).map(name=>[name,{currentSha256:files[name],proposedSha256:digest(proposed[name])}])),
 dedicatedWorkerEnv:{PULSO_WORKER_PROFILE_ID:'nati',PULSO_WORKER_PROCESS_LOCK_FILE:'/tmp/pulso_firestore_worker_nati.lock',PULSO_OPENCLAW_AGENT_DB:'/root/.openclaw/agents/nati/agent/openclaw-agent.sqlite'},
 rollback:'Stop only the dedicated Nati worker, restore the four current-hash files captured before replacement and restart existing services only in the coordinated activation window.',
};
fs.writeFileSync(path.join(outputRoot,'current-runtime-overlay.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
