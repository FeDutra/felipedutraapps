import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {initializeApp as initializeAdmin,deleteApp as deleteAdminApp} from 'firebase-admin/app';
import {getFirestore as getAdminFirestore} from 'firebase-admin/firestore';
import {initializeApp,deleteApp} from 'firebase/app';
import {
  collection,connectFirestoreEmulator,deleteDoc,doc,getDoc,getDocs,getFirestore,
  query,setDoc,updateDoc,where,
} from 'firebase/firestore';

const host=process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8088';
const [hostname,portText]=host.split(':');
const port=Number(portText);
const projectId=process.env.GCLOUD_PROJECT||'demo-pulso-nati';
const root='workspaces/felipe_dutra';
const ownerEmail='felipemachadodutra@gmail.com';
const natiEmail='natalia.bressan@gmail.com';
function webReadConstraints(profile){
  const source=ts.transpileModule(
    fs.readFileSync(new URL('../src/apps/pulso/services/memberQuery.ts',import.meta.url),'utf8'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}},
  ).outputText;
  const module={exports:{}};
  new Function('require','module','exports',source)(name=>{
    if(name==='firebase/firestore')return {where};
    if(name==='../lib/clientProfiles')return {getClientProfile:()=>profile};
    throw new Error('unexpected import: '+name);
  },module,module.exports);
  return module.exports.memberReadConstraints(profile);
}

function client(name,token){
  const app=initializeApp({projectId,apiKey:'demo',appId:'demo'},name);
  const db=getFirestore(app);
  connectFirestoreEmulator(db,hostname,port,{mockUserToken:token});
  return {app,db};
}
async function allowed(label,operation){
  try{return await operation();}
  catch(error){throw new Error(label+' should be allowed: '+(error?.code||error?.message),{cause:error});}
}
async function denied(label,operation){
  try{await operation();}
  catch(error){assert.match(String(error?.code||error?.message),/permission-denied|PERMISSION_DENIED/);return;}
  throw new Error(label+' should be denied');
}

const adminApp=initializeAdmin({projectId},'rules-seed');
const admin=getAdminFirestore(adminApp);
const owner=client('rules-owner',{sub:'uid-fe',email:ownerEmail,email_verified:true});
const nati=client('rules-nati',{sub:'uid-nati',email:natiEmail,email_verified:true});
const outsider=client('rules-outsider',{sub:'uid-other',email:'other@example.com',email_verified:true});

try{
  await admin.doc(root+'/pulso_client_profiles/nati').set({
    id:'nati',kind:'personal',primaryUid:'uid-nati',primaryEmail:natiEmail,
  });

  for(const collection of ['pulso_sessions','pulso_context_states']){
    const ref=doc(owner.db,root+'/'+collection+'/fe_'+collection);
    await allowed(collection+' owner create',()=>setDoc(ref,{profileId:'fe',label:'Fe'}));
    await allowed(collection+' owner update',()=>updateDoc(ref,{label:'Fe 2'}));
    await denied(collection+' owner reclassification',()=>updateDoc(ref,{profileId:'nati'}));
    await allowed(collection+' owner delete',()=>deleteDoc(ref));
    await denied(collection+' owner create in Nati',()=>setDoc(doc(owner.db,root+'/'+collection+'/nati_forbidden'),{profileId:'nati',personalScope:true}));
    await denied(collection+' Nati browser create',()=>setDoc(doc(nati.db,root+'/'+collection+'/nati_direct'),{profileId:'nati',personalScope:true}));
  }

  const legacySession=doc(owner.db,root+'/pulso_sessions/legacy_owner');
  await allowed('legacy Fe create without profileId',()=>setDoc(legacySession,{label:'legacy'}));
  await allowed('legacy Fe update without profileId',()=>updateDoc(legacySession,{label:'legacy 2'}));
  await allowed('legacy Fe normalization to explicit fe',()=>updateDoc(legacySession,{profileId:'fe'}));
  await allowed('legacy Fe delete',()=>deleteDoc(legacySession));

  const ownerArea=doc(owner.db,root+'/pulso_areas/fe_area');
  await allowed('area owner create',()=>setDoc(ownerArea,{profileId:'fe',name:'Fe'}));
  await allowed('area owner update',()=>updateDoc(ownerArea,{name:'Fe 2'}));
  await denied('area owner reclassification',()=>updateDoc(ownerArea,{profileId:'nati'}));
  await allowed('area owner delete',()=>deleteDoc(ownerArea));

  const natiArea=doc(nati.db,root+'/pulso_areas/nati_area');
  await allowed('area Nati create',()=>setDoc(natiArea,{profileId:'nati',personalScope:true,name:'Nati'}));
  await allowed('area Nati update',()=>updateDoc(natiArea,{name:'Nati 2'}));
  await denied('area Nati reclassification',()=>updateDoc(natiArea,{profileId:'fe'}));
  await allowed('area Nati delete',()=>deleteDoc(natiArea));

  const ownerRequest=doc(owner.db,root+'/pulso_requests/fe_request');
  await allowed('request owner create',()=>setDoc(ownerRequest,{profileId:'fe',requestType:'conversation_command',status:'queued'}));
  await allowed('request owner update',()=>updateDoc(ownerRequest,{status:'running'}));
  await denied('request owner reclassification',()=>updateDoc(ownerRequest,{profileId:'nati'}));
  await allowed('request owner delete',()=>deleteDoc(ownerRequest));

  await admin.doc(root+'/pulso_sessions/nati_session').set({profileId:'nati',personalScope:true,label:'Nati'});
  await admin.doc(root+'/pulso_context_states/nati_state').set({profileId:'nati',personalScope:true,contextId:'nati_session'});
  await admin.doc(root+'/pulso_requests/nati_request').set({profileId:'nati',personalScope:true,requestType:'conversation_command'});
  await admin.doc(root+'/pulso_sessions/fe_query').set({profileId:'fe',label:'Fe'});
  await admin.doc(root+'/pulso_sessions/legacy_query').set({label:'legacy'});

  assert.equal((await allowed('Nati profile read',()=>getDoc(doc(nati.db,root+'/pulso_client_profiles/nati')))).exists(),true);
  await denied('Fe cannot read Nati profile',()=>getDoc(doc(owner.db,root+'/pulso_client_profiles/nati')));
  await denied('outsider cannot read Nati profile',()=>getDoc(doc(outsider.db,root+'/pulso_client_profiles/nati')));

  const natiProfile={id:'nati',kind:'personal',access:'personal-primary'};
  const ownerProfile={id:'fe',kind:'owner',access:'owner-pilot'};
  const natiSessions=await allowed('Nati web bootstrap query',()=>getDocs(query(
    collection(nati.db,root+'/pulso_sessions'),...webReadConstraints(natiProfile),
  )));
  assert.deepEqual(natiSessions.docs.map(item=>item.id),['nati_session']);
  await denied('Nati profile-only query is insufficient',()=>getDocs(query(
    collection(nati.db,root+'/pulso_sessions'),
    where('profileId','==','nati'),
  )));
  const ownerSessions=await allowed('Fe web bootstrap query',()=>getDocs(query(
    collection(owner.db,root+'/pulso_sessions'),...webReadConstraints(ownerProfile),
  )));
  assert.deepEqual(ownerSessions.docs.map(item=>item.id),['fe_query']);
  await denied('Fe direct read cannot expose Nati session',()=>getDoc(doc(owner.db,root+'/pulso_sessions/nati_session')));

  console.log('firestore rules behavior: pass');
} finally {
  await Promise.all([deleteApp(owner.app),deleteApp(nati.app),deleteApp(outsider.app)]);
  await deleteAdminApp(adminApp);
}
