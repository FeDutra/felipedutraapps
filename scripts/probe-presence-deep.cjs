// One real, read-only canonical worker job. No timer-generated narration.
const fs=require('node:fs'),http=require('node:http'),{parseEnv}=require('node:util'),{randomUUID}=require('node:crypto');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild'),{chromium}=require('/usr/lib/node_modules/openclaw/node_modules/playwright-core');
const{initializeApp,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth'),{getFirestore}=require('firebase-admin/firestore');
const {createPresenceKnowledgeApi}=require('./presence-knowledge-api.cjs');
const canonical='/root/projects/worktrees/pulso-miniapp-execution-20261124',env=parseEnv(fs.readFileSync(canonical+'/.env.production','utf8'));
process.env.FIREBASE_SERVICE_ACCOUNT_PATH='/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';process.env.FIREBASE_WEB_API_KEY=env.NEXT_PUBLIC_FIREBASE_API_KEY;
const contextId='presence_canary_'+Date.now(),requestId='req_presence_'+randomUUID(),sessionKey='agent:main:pulso:'+contextId;
(async()=>{
const app=initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))}),db=getFirestore(app),root=db.doc('workspaces/felipe_dutra');
const session=root.collection('pulso_sessions').doc(contextId),reqDoc=root.collection('pulso_requests').doc(requestId);
await session.set({id:contextId,label:'teste técnico · presença',areaId:'area_pulso',openclawSessionKey:sessionKey,runtimeStatus:'ready',archived:true,createdAt:new Date(),updatedAt:new Date()});
const {idToken}=await require('../services/pulso-live-voice/firebaseAuthCanary').createOwnerIdToken();
const question='Pesquise nas documentações oficiais do OpenClaw e do LiveKit como manter conversa enquanto uma pesquisa longa acontece. Compare os dois caminhos e traga as fontes.';
const wav='';
let submitted=false,latestStatus='not_submitted',progress=[],finalText='';
const api=createPresenceKnowledgeApi();
const server=http.createServer(async(q,s)=>{
 if(q.url==='/work'&&q.method==='POST'){
  if(q.headers.authorization!=='Bearer '+idToken){s.writeHead(401);return s.end();}
  let raw='';for await(const b of q){raw+=b;if(raw.length>10000){s.writeHead(413);return s.end()}}
  const {text}=JSON.parse(raw);
  if(!submitted){submitted=true;await reqDoc.set({id:requestId,requestType:'conversation_command',status:'queued_for_openclaw',source:'pulso_live',origin:'lotus_live',mode:'voice',originMode:'presence',input:text+'\n\nEnsaio técnico autorizado da integração Presença. Somente leitura. Consulte as fontes oficiais, emita um comentário real após a primeira fonte e finalize com comparação breve e links. Não altere arquivos, não publique e não envie mensagens a terceiros. Não faça perguntas de confirmação.',rawInput:text,displayInput:text,requestedBy:'felipemachadodutra@gmail.com',createdAt:new Date(),requestedAt:new Date(),updatedAt:new Date(),clientCreatedAtMs:Date.now(),contextId,areaId:'area_pulso',chatId:contextId,openclawSessionKey:sessionKey,runtimeSessionKey:sessionKey,approvalMode:'allow_read_only',archived:false,context:{interface:'pulso',locale:'pt-BR',timezone:'America/Sao_Paulo',originMode:'presence',technicalCanary:true},contextWindow:[]});}
  s.setHeader('content-type','application/json');return s.end(JSON.stringify({requestId}));
 }
 if(await api(q,s,new URL(q.url,'http://localhost').pathname))return;
 s.end('<html><body>ensaio técnico</body></html>');
});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
let unsubscribe,unsubReq;
try{
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
const code=esbuild.buildSync({stdin:{contents:"import{GeminiLiveClient}from'./src/lib/pulso/audio/GeminiLiveClient';window.Client=GeminiLiveClient;",resolveDir:process.cwd()},bundle:true,write:false,platform:'browser'}).outputFiles[0].text;await page.addScriptTag({content:code});
await page.evaluate(async({token,audio,contextId})=>{
 const ac=new AudioContext();navigator.mediaDevices.getUserMedia=async()=>{await ac.resume();return ac.createMediaStreamDestination().stream};
 window.proof={turns:[],errors:[],dispatches:0,outputs:[],events:[],playedChunks:0,suppressedDelegationChunks:0,conversationalWhileWorking:false};
 window.client=new Client({relayUrl:'wss://72-62-105-195.nip.io/live-voice/live',getAccessToken:async()=>token,onError:e=>proof.errors.push(e),onStateChange:s=>proof.state=s,conversation:{context:{contextId,label:'ensaio de Presença',workingContext:'Uma consulta rápida lê uma fonte. Pesquisa profunda cruza fontes e continua em segundo plano. Ambas usam a mesma base e a mesma Lótus.'},execute:async t=>{proof.dispatches++;const r=await fetch('/work',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({text:t.userText})});return r.json()},record:t=>proof.turns.push({text:t.userText,answer:t.assistantText,delegated:t.delegated})}});
 const enqueue=client.enqueuePlayback.bind(client);client.enqueuePlayback=data=>{proof.playedChunks++;return enqueue(data)};
 const handle=client.handleMessage.bind(client);client.handleMessage=async raw=>{const m=JSON.parse(typeof raw==='string'?raw:await raw.text());if(client.conversationLane?.suppressAdmissionOutput||client.conversationLane?.turn?.delegated)proof.suppressedDelegationChunks+=(m.serverContent?.modelTurn?.parts||[]).filter(p=>p.inlineData?.data).length;if(m.serverContent?.outputTranscription?.text)proof.outputs.push({text:m.serverContent.outputTranscription.text,at:Date.now(),working:window.deepWorking===true});return handle(raw)};
 await client.start();
},{token:idToken,audio:wav,contextId});
unsubReq=reqDoc.onSnapshot(async snap=>{const d=snap.data();if(!d)return;latestStatus=d.status;console.log(JSON.stringify({requestId,status:d.status}));await page.evaluate(state=>{window.deepWorking=!['success','error','timeout'].includes(state)},d.status).catch(()=>{});if(d.status==='success'&&!finalText){finalText=(d.openclawResult?.responseText||d.result?.responseText||d.result?.summary||'').replace(/<pulso-task>[\s\S]*?<\/pulso-task>/g,'');if(finalText)await page.evaluate(({id,text})=>{proof.events.push({kind:'final',at:Date.now()});client.deliverConversationWork(id,text,true)},{id:requestId,text:finalText}).catch(()=>{});}});
const seen=new Set();unsubscribe=root.collection('pulso_requests').where('contextId','==',contextId).onSnapshot(async snap=>{for(const doc of snap.docs){const d=doc.data();if(d.requestType!=='progress_update'||d.meta?.phase!=='commentary'||seen.has(doc.id))continue;seen.add(doc.id);const text=d.text||d.message;if(!text)continue;progress.push({id:doc.id,text});await page.evaluate(({id,text})=>{proof.events.push({kind:'commentary',at:Date.now()});client.deliverConversationWork(id,text,false)},{id:requestId,text}).catch(()=>{});}});
await page.waitForFunction(()=>client.conversationReady,{},{timeout:30000});
await page.evaluate(text=>{client.conversationLane.handle({serverContent:{inputTranscription:{text}}});client.ws.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text}]}],turnComplete:true}}));},question);
await page.waitForFunction(()=>proof.dispatches>0||proof.errors.length,{},{timeout:55000});
await page.waitForTimeout(5000);
await page.evaluate(()=>{client.conversationLane.handle({serverContent:{inputTranscription:{text:'Qual é a diferença entre consulta rápida e pesquisa profunda?'}}});client.ws.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:'Enquanto isso, responda pelo contexto: qual é a diferença entre consulta rápida e pesquisa profunda? Não abra outra tarefa.'}]}],turnComplete:true}}));});
await page.waitForFunction(()=>proof.events.some(e=>e.kind==='final')||proof.errors.length,{},{timeout:240000}).catch(()=>{});
await page.waitForTimeout(12000);
const result=await page.evaluate(()=>{client.stop();return proof});result.requestId=requestId;result.contextId=contextId;result.workerStatus=latestStatus;result.realCommentary=progress;result.finalReceived=!!finalText;result.pageErrors=errors;result.physicalDevice=false;result.deepInput='typed_test_input_into_same_lane';result.providerTranscriptIncludesSuppressedAudio=true;const workingOutput=result.outputs.filter(o=>o.working).map(o=>o.text).join('');result.conversationalWhileWorking=/consulta rápida/i.test(workingOutput)&&/pesquisa profunda/i.test(workingOutput);
fs.writeFileSync('proof/presence-native-v1/deep-real.json',JSON.stringify(result,null,2));console.log(JSON.stringify({requestId,status:latestStatus,dispatches:result.dispatches,progress:progress.length,final:!!finalText,outputs:result.outputs.length,errors:result.errors}));
}finally{unsubscribe?.();unsubReq?.();await browser.close();server.close();await session.set({archived:true,updatedAt:new Date()},{merge:true});}
process.exit(latestStatus==='success'?0:1);
})().catch(e=>{console.error(e.message);process.exit(1)});
