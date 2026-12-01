const fs=require('node:fs'),{parseEnv}=require('node:util'),esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild'),{chromium}=require('/usr/lib/node_modules/openclaw/node_modules/playwright-core');
const {initializeApp,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
(async()=>{
const env=parseEnv(fs.readFileSync('.env.production','utf8'));const app=initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'lab-proof');const auth=getAuth(app);const user=await auth.getUserByEmail('felipemachadodutra@gmail.com'),token=await auth.createCustomToken(user.uid);
const browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:950}});const errors=[],reads=[],phases=[],logs=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/api/pulso/presence/knowledge'))reads.push(r.status())});page.on('console',m=>{if(/VOICE_SESSION|GEMINI_LIVE|MIC_CAPTURE|PRESENCE_TURN_EVENT/.test(m.text()))logs.push(m.text());if(m.text().includes('PRESENCE_AUDIO_RECEIPT')){try{phases.push(JSON.parse(m.text().slice(m.text().indexOf('{'))).phase)}catch{}}});
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=new AudioContext();window.silentMic=c;await c.resume();return c.createMediaStreamDestination().stream;}});
 await page.goto(fs.readFileSync('.preview-private/vinculo-mail-launch-url','utf8').trim(),{waitUntil:'domcontentloaded',timeout:120000});
 const seed=esbuild.buildSync({stdin:{contents:"import{initializeApp}from'firebase/app';import{getAuth,signInWithCustomToken}from'firebase/auth';window.probeLogin=async(c,t)=>{const a=getAuth(initializeApp(c));await a.authStateReady();await signInWithCustomToken(a,t);};",resolveDir:process.cwd()},bundle:true,write:false,platform:'browser'}).outputFiles[0].text;
 await page.addScriptTag({content:seed});await page.evaluate(async({config,token})=>probeLogin(config,token),{config:{apiKey:env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:env.NEXT_PUBLIC_FIREBASE_APP_ID},token});await page.reload({waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('[data-navigation-revision]').waitFor({state:'visible',timeout:60000});await page.waitForTimeout(8000);const expand=page.getByRole('button',{name:'expandir LIVE',exact:true});if(await expand.isVisible())await expand.click({noWaitAfter:true});await page.getByRole('button',{name:/Lótus — modo presença/}).press('Enter',{noWaitAfter:true,timeout:60000});
 const getController=()=>{const el=document.querySelector('[data-navigation-revision]');let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];for(;f;f=f.return)for(let h=f.memoizedState;h;h=h.next){const v=h.memoizedState?.current;if(v&&typeof v.narratePresenceResult==='function')return v;}};
 await page.waitForTimeout(9000);
 // Obtain controller without replacing its production callbacks.
 const result=await page.evaluate(()=>{const el=document.querySelector('[data-navigation-revision]');let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))],c;for(;f&&!c;f=f.return)for(let h=f.memoizedState;h;h=h.next){const v=h.memoizedState?.current;if(v&&typeof v.narratePresenceResult==='function'){c=v;break}}
 if(!c)return{controller:false};window.labController=c;
 return {controller:true,persistent:c.config.usePersistentConversation,contextId:c.config.activeContextNode.contextId,knowledgeLoaded:!!c.conversationKnowledge,liveConnected:c.isGeminiLiveActive(),hasRead:!!c.geminiLiveClient?.config.conversation?.read,state:c.state};});
 await page.waitForFunction(()=>window.labController?.state==='presence_listening'||window.labController?.state==='error',{},{timeout:40000});
 Object.assign(result,await page.evaluate(()=>({state:labController.state,liveConnected:labController.isGeminiLiveActive(),knowledgeLoaded:!!labController.conversationKnowledge})));
 await page.screenshot({path:'.preview-private/presence-native-lab.png'});
 const revision=await page.evaluate(async()=>await(await fetch('/__pulso_preview')).json());
 await page.evaluate(()=>window.labController?.stop());result.revision=revision.revision;result.apiStatuses=reads;result.phases=phases;result.pageErrors=errors;result.logs=logs;result.physicalDevice=false;
 fs.mkdirSync('proof/presence-native-v1',{recursive:true});fs.writeFileSync('proof/presence-native-v1/lab-ui.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(!result.persistent||!result.knowledgeLoaded||!result.liveConnected||errors.length)process.exitCode=1;
}finally{await browser.close();}process.exit(process.exitCode||0);
})().catch(e=>{console.error(e.message);process.exit(1)});
