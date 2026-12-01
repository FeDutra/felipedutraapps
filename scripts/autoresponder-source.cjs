// Consent is canonical in Correspondência. No list enrolment in test-only mode.
const fs=require('node:fs'),crypto=require('node:crypto');
const {mautic}=require('./correspondencias-api.cjs');
const STATE='/root/.openclaw/workspace/data/autoresponder-runtime.json';
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
function load(){return JSON.parse(fs.readFileSync(STATE,'utf8'));}
function store(state){const tmp=STATE+'.next';fs.writeFileSync(tmp,JSON.stringify(state,null,2),{mode:0o600});fs.renameSync(tmp,STATE);}
function db(){const{getApps,initializeApp,cert}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='autoresponder-source')||initializeApp({credential:cert(JSON.parse(fs.readFileSync('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json')))},'autoresponder-source');return getFirestore(app);}
function time(value){return value?.toDate?.()?.getTime()||Date.parse(value)||0;}
function plan(source,activationAt,now=Date.now()){
 if(source.status!=='active'||!source.consentAt||!source.confirmedAt||source.unsubscribedAt)return {eligible:false,reason:'consent-not-active'};
 const confirmedAt=time(source.confirmedAt);if(!confirmedAt||confirmedAt<time(activationAt))return {eligible:false,reason:'before-activation'};
 if(now-confirmedAt>60000)return {eligible:false,reason:'entry-delayed-needs-reconciliation',dueAt:new Date(confirmedAt+3600000).toISOString()};
 return {eligible:true,confirmedAt:new Date(confirmedAt).toISOString(),dueAt:new Date(confirmedAt+3600000).toISOString()};
}
async function enrollConfirmed({docId,source,state,engine=mautic,saveState=store,now=Date.now()}){
 const email=(source.email||'').trim().toLowerCase();if(digest(email)!==docId)throw Error('source identity mismatch');
 const result=plan(source,state.activationAt,now);if(!result.eligible)return result;
 if(state.mode!=='live')return {...result,enrolled:false,reason:'campaign-held'};
 const campaign=(await engine('campaigns/'+state.campaignId)).campaign;if(!campaign.isPublished)return {...result,enrolled:false,reason:'campaign-paused'};
 state.contacts||={};let mapped=state.contacts[docId];if(mapped?.entry==='accepted')return {...result,enrolled:true,replayed:true};
 if(!mapped){state.contacts[docId]={entry:'reconciling',confirmedAt:result.confirmedAt};saveState(state);mapped=state.contacts[docId];}
 if(!mapped.contactId){const lookup=await engine('contacts?search='+encodeURIComponent('email:"'+email+'"')+'&limit=20');const contacts=Object.values(lookup.contacts||{}).filter(c=>c.fields?.all?.email?.toLowerCase()===email);if(contacts.length>1)throw Error('duplicate contact requires reconciliation');let contact=contacts[0];if(!contact){if(mapped.createUncertain)throw Error('uncertain contact creation requires reconciliation');mapped.createUncertain=true;saveState(state);contact=(await engine('contacts/new','POST',{email,firstname:source.name||'',tags:['pulso-correspondencia']})).contact;}if(!contact?.id)throw Error('contact identity unavailable');mapped.contactId=contact.id;delete mapped.createUncertain;saveState(state);}
 const contact=(await engine('contacts/'+mapped.contactId)).contact;if((contact.doNotContact||[]).some(x=>x.channel==='email'))return {...result,enrolled:false,reason:'suppressed-in-engine'};
 mapped.entry='submitting';saveState(state);await engine('campaigns/'+state.campaignId+'/contact/'+mapped.contactId+'/add','POST',{});mapped.entry='accepted';mapped.enrolledAt=new Date(now).toISOString();mapped.entryLagSeconds=Math.max(0,(now-time(source.confirmedAt))/1000);saveState(state);return {...result,enrolled:true,entryLagSeconds:mapped.entryLagSeconds};
}
async function sync({readState=load,saveState=store,engine=mautic,database=db()}={}){
 const state=readState();const collection=database.collection('workspaces/felipe_dutra/correspondence_subscribers');
 const source=await collection.get();let pending=0,active=0,suppressed=0;
 for(const doc of source.docs){const s=doc.data();if(s.status==='active')active++;else if(s.status==='pending')pending++;let mapping=state.contacts?.[doc.id];if(mapping?.entry!=='accepted'&&state.mode==='live'){await enrollConfirmed({docId:doc.id,source:s,state,engine,saveState});mapping=state.contacts?.[doc.id];}if(!mapping?.contactId)continue;
  const contact=(await engine('contacts/'+mapping.contactId)).contact;const canonicalEmail=(s.email||'').trim().toLowerCase();if(digest(canonicalEmail)!==doc.id||contact.fields?.all?.email?.toLowerCase()!==canonicalEmail)throw Error('source identity mismatch');
  const nativeDnc=(contact.doNotContact||[]).some(x=>x.channel==='email');
  if(s.status!=='active'&&!nativeDnc){await engine('contacts/'+mapping.contactId+'/dnc/email/add','POST',{reason:1,comments:'Correspondência · consentimento inativo'});await engine('campaigns/'+state.campaignId+'/contact/'+mapping.contactId+'/remove','POST',{});suppressed++;}
  if(nativeDnc&&s.status==='active'){const{FieldValue}=require('firebase-admin/firestore');await doc.ref.update({status:'unsubscribed',unsubscribedAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp(),lastDeliveryStatus:'unsubscribed_via_autoresponder'});suppressed++;}
 }
 // Execution remains separate from reconciliation: enabling the list requires an explicit cut.
 if(state.mode==='live'){const{execFileSync}=require('node:child_process');for(const command of ['mautic:campaigns:update','mautic:campaigns:trigger'])execFileSync('docker',['exec','-u','www-data','-w','/var/www/html','pulso-autoresponder-pilot-web-1','php','bin/console',command,'--campaign-id='+state.campaignId,'--no-interaction'],{timeout:50000,stdio:'ignore'});}
 state.source={state:'connected',checkedAt:new Date().toISOString(),records:source.size,active,pending,suppressed};saveState(state);return {source:state.source,mode:state.mode,entryEnabled:state.mode==='live'};
}
module.exports={load,store,db,plan,sync,enrollConfirmed};
if(require.main===module)sync().then(x=>console.log(JSON.stringify(x))).catch(()=>{console.error('source reconciliation unavailable');process.exitCode=1;});
