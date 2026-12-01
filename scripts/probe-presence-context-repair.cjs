// Read-only contextual provider test. Does not create requests or use the physical microphone.
const fs=require('node:fs'),{Readable}=require('node:stream'),{parseEnv}=require('node:util');
const esbuild=require('/usr/lib/node_modules/openclaw/node_modules/esbuild');
const {WebSocket}=require('/opt/pulso-live-voice/node_modules/ws');
const {createPresenceKnowledgeApi}=require('./presence-knowledge-api.cjs');
const canonical='/root/projects/worktrees/pulso-miniapp-execution-20261124';
const env=parseEnv(fs.readFileSync(canonical+'/.env.production','utf8'));
process.env.FIREBASE_SERVICE_ACCOUNT_PATH='/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json';process.env.FIREBASE_WEB_API_KEY=env.NEXT_PUBLIC_FIREBASE_API_KEY;
const code=esbuild.buildSync({entryPoints:['src/lib/pulso/presence/PresenceConversationContract.ts'],bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);
(async()=>{
 const {idToken}=await require('../services/pulso-live-voice/firebaseAuthCanary').createOwnerIdToken();
 const handler=createPresenceKnowledgeApi();
 async function read(source,args={}){const req=Readable.from([Buffer.from(JSON.stringify({contextId:'pulso_business',source,...args}))]);req.method='POST';req.headers={authorization:'Bearer '+idToken};let result;await handler(req,{writeHead(status){this.status=status},end(body){result={http:this.status,...JSON.parse(body)}}},'/api/pulso/presence/knowledge');return result;}
 const bootstrap=await read('bootstrap');if(bootstrap.http!==200)throw Error('bootstrap failed');
 const questions=['Qual o nome da minha esposa?','Você sabe o que é a escola Guaí?','Preciso do link da campanha da Sara no Notion.'];
 const results=[];
 for(const question of questions){
  const r={question,text:'',reads:[],audioChunks:0,completed:false,deepCalls:0};
  await new Promise(resolve=>{const ws=new WebSocket('wss://72-62-105-195.nip.io/live-voice/live');const started=Date.now();let pending=0;const timer=setTimeout(()=>{r.timeout=true;ws.close();resolve()},45000);
   const done=()=>{clearTimeout(timer);r.ms=Date.now()-started;resolve()};
   ws.on('open',()=>ws.send(JSON.stringify({auth:{firebaseIdToken:idToken}})));
   ws.on('message',async raw=>{const m=JSON.parse(raw.toString());
    if(m.authComplete)ws.send(JSON.stringify({setup:mod.exports.conversationSetup({contextId:'pulso_business',label:'BUSINESS',knowledge:bootstrap})}));
    if(m.setupComplete)ws.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:question}]}],turnComplete:true}}));
    for(const c of m.toolCall?.functionCalls||[]){pending++;let response;if(c.name==='consultar_fonte'){const result=await read(c.args.fonte,{query:c.args.query,pageId:c.args.pageId});r.reads.push({source:c.args.fonte,query:c.args.query,http:result.http,matches:result.result?.matches?.length});response={status:result.ok?'completed':'failed',result};}else{r.deepCalls++;response={status:'failed',error:'read_only_probe'};}
     if(ws.readyState===1)ws.send(JSON.stringify({toolResponse:{functionResponses:[{id:c.id,name:c.name,response,scheduling:'WHEN_IDLE'}]}}));pending--;}
    if(m.serverContent?.outputTranscription?.text)r.text+=m.serverContent.outputTranscription.text;
    r.audioChunks+=(m.serverContent?.modelTurn?.parts||[]).filter(p=>p.inlineData?.data).length;
    if(m.serverContent?.turnComplete&&!pending&&r.text){r.completed=true;ws.close();done()}
    if(m.error){r.error=m.error;ws.close();done()}
   });ws.on('close',done);ws.on('error',e=>{r.error=e.message;done()});
  });results.push(r);console.log(JSON.stringify(r));
 }
 const pass=results.every(r=>r.completed&&r.audioChunks&&!r.deepCalls&&!r.error)&&/Nati/i.test(results[0].text)&&/escola|filhas|associativa/i.test(results[1].text)&&results[2].reads.some(r=>r.source==='notion'&&r.http===200)&&/https:|notion|campanha/i.test(results[2].text)&&!results.some(r=>/não (?:tenho acesso|posso ajudar)/i.test(r.text));
 const dir='/root/proofs/pulso-presence-context-20261129';fs.mkdirSync(dir,{recursive:true,mode:0o700});fs.writeFileSync(dir+'/provider-context.json',JSON.stringify({pass,results,physicalMicrophone:false,textIngress:true},null,2));process.exit(pass?0:1);
})().catch(e=>{console.error(e.message);process.exit(1)});
