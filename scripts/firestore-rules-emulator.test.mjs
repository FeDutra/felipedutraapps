import assert from 'node:assert/strict';
import {initializeApp as initializeAdmin,deleteApp as deleteAdminApp} from 'firebase-admin/app';
import {getFirestore as getAdminFirestore} from 'firebase-admin/firestore';
import {initializeApp,deleteApp} from 'firebase/app';
import {
  collection,connectFirestoreEmulator,deleteDoc,doc,getDoc,getDocs,getFirestore,
  setDoc,updateDoc,
} from 'firebase/firestore';

const host=process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8088';
const [hostname,portText]=host.split(':');
const port=Number(portText);
const projectId=process.env.GCLOUD_PROJECT||'demo-pulso-nati';
const root='workspaces/felipe_dutra';
const ownerEmail='felipemachadodutra@gmail.com';
const natiEmail='natalia.bressan@gmail.com';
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

  const personalRoot=root+'/pulso_client_profiles/nati';
  const conversationCollections=['pulso_areas','pulso_sessions','pulso_context_states','pulso_requests'];

  for(const name of conversationCollections){
    await admin.doc(root+'/'+name+'/fe_'+name).set({
      profileId:'fe',label:'Fe',requestType:name==='pulso_requests'?'conversation_command':null,
    });
    await admin.doc(personalRoot+'/'+name+'/nati_'+name).set({
      profileId:'nati',personalScope:true,personalOwnerUid:'uid-nati',
      label:'Nati',requestType:name==='pulso_requests'?'conversation_command':null,
    });
  }
  await admin.doc(root+'/pulso_sessions/legacy_query').set({label:'legacy'});

  assert.equal((await allowed('Nati profile read',()=>getDoc(doc(nati.db,personalRoot)))).exists(),true);
  await denied('Fe cannot read Nati profile',()=>getDoc(doc(owner.db,personalRoot)));
  await denied('outsider cannot read Nati profile',()=>getDoc(doc(outsider.db,personalRoot)));

  for(const name of conversationCollections){
    const legacyQuery=await allowed('legacy Fe unfiltered '+name,()=>getDocs(collection(owner.db,root+'/'+name)));
    assert.ok(legacyQuery.docs.some(item=>item.id==='fe_'+name));
    assert.equal(legacyQuery.docs.some(item=>item.id.startsWith('nati_')),false);

    const personalQuery=await allowed('Nati unfiltered isolated '+name,()=>getDocs(collection(nati.db,personalRoot+'/'+name)));
    assert.deepEqual(personalQuery.docs.map(item=>item.id),['nati_'+name]);

    await denied('Nati cannot query Fe '+name,()=>getDocs(collection(nati.db,root+'/'+name)));
    await denied('Fe cannot query Nati '+name,()=>getDocs(collection(owner.db,personalRoot+'/'+name)));
    await denied('Nati cannot direct-read Fe '+name,()=>getDoc(doc(nati.db,root+'/'+name+'/fe_'+name)));
    await denied('Fe cannot direct-read Nati '+name,()=>getDoc(doc(owner.db,personalRoot+'/'+name+'/nati_'+name)));
    await denied('Fe cannot write Nati into global '+name,()=>setDoc(doc(owner.db,root+'/'+name+'/nati_forbidden'),{profileId:'nati',personalScope:true,personalOwnerUid:'uid-nati'}));
  }

  const ownerSession=doc(owner.db,root+'/pulso_sessions/fe_crud');
  await allowed('Fe session create',()=>setDoc(ownerSession,{profileId:'fe',label:'Fe'}));
  await allowed('Fe session update',()=>updateDoc(ownerSession,{label:'Fe 2'}));
  await allowed('Fe session delete',()=>deleteDoc(ownerSession));

  const natiArea=doc(nati.db,personalRoot+'/pulso_areas/nati_area_crud');
  const natiAreaData={profileId:'nati',personalScope:true,personalOwnerUid:'uid-nati',name:'Nati'};
  await allowed('Nati area create',()=>setDoc(natiArea,natiAreaData));
  await allowed('Nati area update',()=>updateDoc(natiArea,{name:'Nati 2'}));
  await denied('Nati area scope mutation',()=>updateDoc(natiArea,{profileId:'fe'}));
  await allowed('Nati area delete',()=>deleteDoc(natiArea));

  for(const name of ['pulso_sessions','pulso_context_states','pulso_requests']){
    await denied('Nati browser write denied '+name,()=>setDoc(
      doc(nati.db,personalRoot+'/'+name+'/forbidden'),
      {profileId:'nati',personalScope:true,personalOwnerUid:'uid-nati'},
    ));
  }

  console.log('firestore rules behavior: pass');
} finally {
  await Promise.all([deleteApp(owner.app),deleteApp(nati.app),deleteApp(outsider.app)]);
  await deleteAdminApp(adminApp);
}
