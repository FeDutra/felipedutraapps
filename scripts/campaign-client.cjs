// Host-authorized agent route, same planner/receipts as authenticated UI. No credential values emitted.
const {initializeApp,getApps,cert}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');
const {createCampaignEngine}=require('./campaign-engine.cjs');
async function call(input){const app=getApps().find(a=>a.name==='campaign-client')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'campaign-client');const user=await getAuth(app).getUserByEmail('felipemachadodutra@gmail.com');const engine=createCampaignEngine();try{return engine.run(user.uid,input)}finally{engine.close()}}
module.exports={call};if(require.main===module){let raw='';process.stdin.on('data',c=>raw+=c);process.stdin.on('end',()=>call(JSON.parse(raw)).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1}));}
