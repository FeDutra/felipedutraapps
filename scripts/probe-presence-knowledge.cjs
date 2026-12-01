const fs=require('node:fs'),{Readable}=require('node:stream'),{parseEnv}=require('node:util');
const {initializeApp,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
const {createPresenceKnowledgeApi}=require('./presence-knowledge-api.cjs');
(async()=>{
 const env=parseEnv(fs.readFileSync('/root/projects/worktrees/pulso-miniapp-execution-20261124/.env.production','utf8'));
 const app=initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'presence-proof');const auth=getAuth(app);const u=await auth.getUserByEmail('felipemachadodutra@gmail.com');
 const custom=await auth.createCustomToken(u.uid);const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key='+env.NEXT_PUBLIC_FIREBASE_API_KEY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:custom,returnSecureToken:true})});const {idToken}=await r.json();if(!idToken)throw Error('auth_failed');
 const handler=createPresenceKnowledgeApi(),results=[];
 for(const body of [{source:'bootstrap'},{source:'history'},{source:'web',query:'OpenClaw realtime sessions delegation documentation'},{source:'notion',pageId:'4265166d310581ec8e8be5f276b99a8a'},{source:'memory',query:'Presença progresso real'},{source:'status'}]){
  const req=Readable.from([Buffer.from(JSON.stringify({contextId:'pulso_business',...body}))]);req.method='POST';req.headers={authorization:'Bearer '+idToken};let response;const start=Date.now();await handler(req,{writeHead(status){this.status=status},end(raw){response={status:this.status,data:JSON.parse(raw)}}},'/api/pulso/presence/knowledge');
  const data=response.data;results.push({source:body.source,http:response.status,elapsedMs:Date.now()-start,hasResult:!!data.result,resultBytes:JSON.stringify(data.result||'').length,hasIdentity:!!data.result?.identity,hasDocuments:!!data.result?.documents?.length,historyMessages:data.result?.messages?.length,error:data.error});console.log(JSON.stringify(results.at(-1)));
 }
 fs.writeFileSync('proof/presence-native-v1/real-reads.json',JSON.stringify(results,null,2));
 process.exit(results.filter(r=>r.http!==200&&r.source!=='memory').length?1:0);
})().catch(e=>{console.error(e.message);process.exit(1)});
