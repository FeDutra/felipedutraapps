// Real provider + real knowledge API. Input is synthetic; no physical acceptance implied.
const fs=require('node:fs'),http=require('node:http'),{parseEnv}=require('node:util'),{spawnSync}=require('node:child_process');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild'),{chromium}=require('/usr/lib/node_modules/openclaw/node_modules/playwright-core');
const {createPresenceKnowledgeApi}=require('./presence-knowledge-api.cjs');
const canonical='/root/projects/worktrees/pulso-miniapp-execution-20261124';
const env=parseEnv(fs.readFileSync(canonical+'/.env.production','utf8'));
process.env.FIREBASE_SERVICE_ACCOUNT_PATH='/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';process.env.FIREBASE_WEB_API_KEY=env.NEXT_PUBLIC_FIREBASE_API_KEY;
(async()=>{
 const input='Vê a última mensagem do Rodrigo Ubarana no meu WhatsApp e vai me falando o passo a passo até você ver isso.';
 const r=await fetch('https://72-62-105-195.nip.io/tts/v1/audio/speech',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:'kokoro',input,voice:'pf_dora',response_format:'wav'}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('fixture_tts_'+r.status);
 const audio=Buffer.from(await r.arrayBuffer());const out='/root/proofs/pulso-presence-silence-20261129/rodrigo.wav';const cv=spawnSync('ffmpeg',['-y','-hide_banner','-loglevel','error','-i','pipe:0','-af','apad=pad_dur=20','-ar','48000','-ac','1',out],{input:audio});if(cv.status)throw Error('fixture_convert_failed');
 const {idToken}=await require('../services/pulso-live-voice/firebaseAuthCanary').createOwnerIdToken();
 const handle=createPresenceKnowledgeApi();const server=http.createServer(async(q,s)=>{if(await handle(q,s,new URL(q.url,'http://local').pathname))return;s.end('<html><body>ensaio técnico</body></html>')});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
 try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 const code=esbuild.buildSync({stdin:{contents:"import{GeminiLiveClient}from'./src/lib/pulso/audio/GeminiLiveClient';window.Client=GeminiLiveClient;",resolveDir:process.cwd()},bundle:true,write:false,platform:'browser'}).outputFiles[0].text;await page.addScriptTag({content:code});
 await page.evaluate(async({token,audio})=>{
 const context=new AudioContext(),buffer=await context.decodeAudioData(Uint8Array.from(atob(audio),x=>x.charCodeAt(0)).buffer);
 navigator.mediaDevices.getUserMedia=async()=>{const destination=context.createMediaStreamDestination(),source=context.createBufferSource();source.buffer=buffer;source.connect(destination);await context.resume();source.start(context.currentTime+.7);return destination.stream};
 window.proof={lastSpeech:null,firstPlayback:null,reads:[],turns:[],errors:[],audioChunks:0,playbacks:0,deepCalls:0};
 const send=WebSocket.prototype.send;WebSocket.prototype.send=function(data){const m=JSON.parse(data);if(m.realtimeInput?.audio?.data){const b=Uint8Array.from(atob(m.realtimeInput.audio.data),x=>x.charCodeAt(0)),pcm=new Int16Array(b.buffer);let e=0;for(const n of pcm)e+=n*n;if(Math.sqrt(e/pcm.length)>150)proof.lastSpeech=performance.now();}return send.call(this,data)};
 const read=async(source,args={})=>{const start=performance.now();const r=await fetch('/api/pulso/presence/knowledge',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({contextId:'pulso_business',source,query:args.query,pageId:args.pageId,chatId:args.chatId,senderId:args.senderId})});const data=await r.json();window.proof.reads.push({source,step:data.result?.step,http:r.status,ms:performance.now()-start});if(!r.ok)throw Error(data.error);return data;};
 const bootstrap=await read('bootstrap');
 window.client=new Client({relayUrl:'wss://72-62-105-195.nip.io/live-voice/live',getAccessToken:async()=>token,onStateChange:s=>window.proof.state=s,onError:e=>window.proof.errors.push(e),onAudioReceipt:r=>{if(r.phase==='playback_started'){window.proof.playbacks++;if(proof.firstPlayback===null)proof.firstPlayback=performance.now();}},conversation:{context:{contextId:'pulso_business',label:'BUSINESS',knowledge:bootstrap},read,execute:async()=>{window.proof.deepCalls++;throw Error('This test requests a quick read, not a deep action');},record:t=>window.proof.turns.push(t)}});
 const original=client.enqueuePlayback.bind(client);client.enqueuePlayback=data=>{window.proof.audioChunks++;return original(data)};
 await client.start();
 },{token:idToken,audio:fs.readFileSync(out).toString('base64')});
 try{await page.waitForFunction(()=>window.proof.errors.length>0||(window.proof.reads.some(r=>r.step==='messages_read')&&window.proof.turns.some(t=>t.assistantText)),{},{timeout:55000});await page.waitForTimeout(2500);}catch{await page.evaluate(()=>window.proof.timeout=true)}
 const result=await page.evaluate(()=>{client.stop();return {...window.proof,physicalMicrophone:false,physicalSpeaker:false,realProvider:true,realKnowledge:true}});result.pageErrors=errors;result.speechEndToFirstAudioMs=result.firstPlayback!==null&&result.lastSpeech!==null?Math.round(result.firstPlayback-result.lastSpeech):null;result.turns=result.turns.map(({id,userText,assistantText,delegated,interrupted})=>({id,userText,assistantText,delegated,interrupted}));fs.writeFileSync('/root/proofs/pulso-presence-silence-20261129/pcm-whatsapp.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 if(result.errors.length||result.pageErrors.length||!result.reads.some(r=>r.source==='whatsapp'&&r.http===200)||!result.audioChunks||result.deepCalls!==0||!result.reads.some(r=>r.step==='messages_read'))process.exitCode=1;
 }finally{await browser.close();server.close();}
 process.exit(process.exitCode||0);
})().catch(e=>{console.error(e.message);process.exit(1)});
