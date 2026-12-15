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
 strategy:'Verify all current hashes, apply only the reviewed personal-profile hunks, run node --check and runtime tests, then atomically replace the three consumer files together. Never copy the older runtime-candidate snapshot over the live adapter.',
 files:Object.fromEntries(Object.keys(files).map(name=>[name,{currentSha256:files[name],proposedSha256:digest(proposed[name])}])),
 rollback:'Restore the three current-hash files captured before replacement and restart only in the coordinated activation window.',
};
fs.writeFileSync(path.join(outputRoot,'current-runtime-overlay.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
