// Real provider, synthetic PCM; tool admission intercepted (no actual user work).
const fs=require('node:fs'),assert=require('node:assert/strict');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild'),{chromium}=require('/usr/lib/node_modules/openclaw/node_modules/playwright-core');
const canonical='/root/projects/worktrees/pulso-miniapp-execution-20261124';
const out='/root/proofs/pulso-presence-mesa-echo-20261130';
(async()=>{
 const env=require('node:util').parseEnv(fs.readFileSync(canonical+'/.env.production','utf8'));
 process.env.FIREBASE_SERVICE_ACCOUNT_PATH='/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';
 process.env.FIREBASE_WEB_API_KEY=env.NEXT_PUBLIC_FIREBASE_API_KEY;
 const {idToken}=await require(canonical+'/services/pulso-live-voice/firebaseAuthCanary').createOwnerIdToken();
 const browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 try {
  for(const mode of ['continuation']) {
   const text=mode==='continuation'?'Bora fazer o teste, filha.':'Lótus, explique em duas frases o que é uma composição editorial.';
   const r=await fetch('https://72-62-105-195.nip.io/tts/v1/audio/speech',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:'kokoro',input:text,voice:'pf_dora',response_format:'wav'}),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('fixture_tts_'+r.status);
   const audio=Buffer.from(await r.arrayBuffer()).toString('base64');
   const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:33115/__pulso_preview',{waitUntil:'domcontentloaded'});
   await p.addScriptTag({content:esbuild.buildSync({stdin:{contents:"import{GeminiLiveClient}from'./src/lib/pulso/audio/GeminiLiveClient';window.Client=GeminiLiveClient;",resolveDir:process.cwd()},bundle:true,write:false,platform:'browser'}).outputFiles[0].text});
   await p.evaluate(async({token,audio,mode})=>{
    window.proof={mode,turns:[],calls:[],receipts:[],errors:[],chunks:0,echoScores:[]};
    const input=new AudioContext(),dest=input.createMediaStreamDestination();await input.resume();
    const wav=await input.decodeAudioData(Uint8Array.from(atob(audio),x=>x.charCodeAt(0)).buffer);
    navigator.mediaDevices.getUserMedia=async()=>{const human=input.createBufferSource();human.buffer=wav;human.connect(dest);human.start(input.currentTime+1);return dest.stream;};
    window.client=new Client({relayUrl:'wss://72-62-105-195.nip.io/live-voice/live',getAccessToken:async()=>token,onStateChange:s=>proof.state=s,onError:x=>proof.errors.push(x),onAudioReceipt:r=>proof.receipts.push(r),conversation:{context:{contextId:'synthetic_mesa_probe',lastDelivery:mode==='continuation'?{requestId:'prior',text:'Fe, proponho testar a composição editorial do EIXO, com títulos mais fortes e separadores finos. Ainda não apliquei.'}:undefined,mesa:mode==='continuation'?{id:'test',title:'Proposta editorial',content:'Proposta de ajuste ainda não aplicada.'}:undefined},execute:async t=>{proof.calls.push(t);return{requestId:'intercepted_test_only'}},record:t=>proof.turns.push(t)}});
    const enqueue=client.enqueuePlayback.bind(client);client.enqueuePlayback=data=>{proof.chunks++;return enqueue(data)};
    await client.start();
   },{token:idToken,audio,mode});
   await p.waitForFunction(()=>proof.calls.length||proof.turns.some(t=>t.assistantText)||proof.errors.length,{},{timeout:45000});
   if(mode==='echo')await p.waitForTimeout(10000);
   const result=await p.evaluate(()=>{client.stop();return {...proof,physicalDevice:false,actualWorkDispatched:false}});result.pageErrors=errors;
   fs.writeFileSync(out+'/provider-'+mode+'.json',JSON.stringify(result,null,2));
   console.log(JSON.stringify({mode,calls:result.calls.length,turns:result.turns.map(t=>({input:t.userText,answer:t.assistantText,interrupted:t.interrupted})),echoFrames:result.receipts.filter(r=>r.phase==='residual_echo_suppressed').map(r=>r.frameCount),errors}));
   assert.deepEqual(errors,[]);assert.deepEqual(result.errors,[]);
   if(mode==='continuation'){assert.equal(result.calls.length,1);assert.equal(result.calls[0].context.mesa.id,'test');assert.equal(result.calls[0].context.lastDelivery.requestId,'prior');}
   else {assert.ok(result.receipts.some(r=>r.phase==='residual_echo_suppressed'));assert.equal(result.calls.length,0);assert.equal(result.turns.filter(t=>t.userText).length,1);assert.equal(result.turns[0].interrupted,false);}
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.replace(/https?:\/\/[^\s]+/g,'[URL]'));process.exitCode=1});
