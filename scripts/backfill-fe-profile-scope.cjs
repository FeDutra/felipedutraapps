#!/usr/bin/env node
const fs=require('node:fs');
const path=require('node:path');
const {initializeApp,getApps,cert}=require('firebase-admin/app');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');

const ROOT='workspaces/felipe_dutra';
const PROJECT='felipedutraapps';
const credentialPath='/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';
const args=new Map(process.argv.slice(2).map(value=>{const [key,...rest]=value.split('=');return [key,rest.join('=')||true];}));
const apply=args.has('--apply');
const rollback=args.get('--rollback');
const manifestArg=args.get('--manifest');
if(apply&&rollback)throw Error('choose_apply_or_rollback');
if((apply||rollback)&&args.get('--expected-project')!==PROJECT)throw Error('expected_project_required');
if(apply&&!manifestArg)throw Error('manifest_path_required_for_apply');

const app=getApps().find(item=>item.name==='profile-scope-backfill')||initializeApp({
  credential:cert(require(credentialPath)),projectId:PROJECT,
},'profile-scope-backfill');
const db=getFirestore(app);

function isPublic(id,data={}){
  return String(id).startsWith('public_')||String(data.contextId||'').startsWith('public_')
    || data.publicSurface===true||data.bootstrapVersion==='public-isolated-v1'||data.source==='fe_site_public';
}
function isPersonal(id,data={}){
  return String(id).startsWith('personal_')||data.personalScope===true||data.profileId==='nati';
}
async function inventory(){
  const names=['pulso_sessions','pulso_areas','pulso_requests','pulso_context_states'];
  const snapshots=Object.fromEntries(await Promise.all(names.map(async name=>[name,await db.collection(ROOT+'/'+name).get()])));
  const sessionScope=new Map(),plan=[],skipped={public:0,personal:0,meta:0,ambiguous:0};
  for(const item of snapshots.pulso_sessions.docs){
    const data=item.data();
    if(typeof data.profileId==='string'){sessionScope.set(item.id,data.profileId);continue;}
    if(item.id.startsWith('meta_')){skipped.meta++;continue;}
    if(isPublic(item.id,data)){skipped.public++;continue;}
    if(isPersonal(item.id,data)){skipped.personal++;continue;}
    sessionScope.set(item.id,'fe');
    plan.push({path:item.ref.path,profileId:'fe',collection:'pulso_sessions'});
  }
  for(const item of snapshots.pulso_areas.docs){
    const data=item.data();
    if(typeof data.profileId==='string')continue;
    if(isPublic(item.id,data)){skipped.public++;continue;}
    if(isPersonal(item.id,data)){skipped.personal++;continue;}
    plan.push({path:item.ref.path,profileId:'fe',collection:'pulso_areas'});
  }
  for(const name of ['pulso_requests','pulso_context_states']){
    for(const item of snapshots[name].docs){
      const data=item.data();
      if(typeof data.profileId==='string')continue;
      if(isPublic(item.id,data)){skipped.public++;continue;}
      if(isPersonal(item.id,data)){skipped.personal++;continue;}
      const contextId=String(data.contextId||item.id),scope=sessionScope.get(contextId);
      if(scope)plan.push({path:item.ref.path,profileId:scope,collection:name});
      else if(contextId.startsWith('client_'))skipped.ambiguous++;
      else plan.push({path:item.ref.path,profileId:'fe',collection:name});
    }
  }
  return {plan,skipped,counts:Object.fromEntries(names.map(name=>[name,plan.filter(item=>item.collection===name).length]))};
}
async function commitUpdates(rows,valueFor){
  for(let offset=0;offset<rows.length;offset+=400){
    const batch=db.batch();
    for(const row of rows.slice(offset,offset+400))batch.update(db.doc(row.path),valueFor(row));
    await batch.commit();
  }
}
async function main(){
  if(rollback){
    const manifest=JSON.parse(fs.readFileSync(path.resolve(String(rollback)),'utf8'));
    if(manifest.project!==PROJECT||!Array.isArray(manifest.rows))throw Error('invalid_manifest');
    const conflicts=[];
    for(const row of manifest.rows){
      const snap=await db.doc(row.path).get();
      if(!snap.exists||snap.data().profileId!==row.profileId)conflicts.push(row.path);
    }
    if(conflicts.length)throw Error('rollback_conflict:'+conflicts.slice(0,8).join(','));
    await commitUpdates(manifest.rows,()=>({profileId:FieldValue.delete()}));
    console.log(JSON.stringify({mode:'rollback',restored:manifest.rows.length,manifest:path.resolve(String(rollback))}));
    return;
  }
  const result=await inventory();
  const summary={mode:apply?'apply':'dry-run',project:PROJECT,total:result.plan.length,counts:result.counts,skipped:result.skipped};
  if(!apply){console.log(JSON.stringify(summary));return;}
  const manifest={schema:1,project:PROJECT,createdAt:new Date().toISOString(),base:'profileId field absent',rows:result.plan};
  const manifestPath=path.resolve(String(manifestArg));
  fs.mkdirSync(path.dirname(manifestPath),{recursive:true});
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  await commitUpdates(result.plan,row=>({profileId:row.profileId}));
  console.log(JSON.stringify({...summary,manifest:manifestPath}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
