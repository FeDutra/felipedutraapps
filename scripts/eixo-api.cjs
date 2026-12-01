const {OWNER}=require('./eixo-engine.cjs');
function createEixoApi({engine={run:require('./eixo-client.cjs').call},verify,campaignEngine}={}){
 let check=verify; let campaigns=campaignEngine;
 return async(req,res,p)=>{
  if(p.replace(/\/$/,'')!=='/api/pulso/eixo')return false;
  const send=(s,d)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(d))};
  try{
   if(req.method!=='POST'){send(405,{});return true;}const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token){send(401,{});return true;}
   if(!check){const{initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='eixo-api')||initializeApp({projectId:'felipedutraapps'},'eixo-api');check=t=>getAuth(app).verifyIdToken(t);}
   let u;try{u=await check(token)}catch{send(401,{});return true;}if(!u.uid||u.email!==OWNER||!u.email_verified){send(403,{});return true;}
   let raw='';for await(const b of req){raw+=b;if(Buffer.byteLength(raw)>150000){send(413,{});return true;}}
   const input=JSON.parse(raw); let data; if (String(input.action).startsWith('campaign')) { campaigns ||= require('./campaign-engine.cjs').createCampaignEngine(); data=campaigns.run(u.uid,input); } else { data=await engine.run(input); } send(200,data);
  }catch(e){send(409,{error:/fetch failed|ECONNREFUSED/.test(e.message)?'central temporariamente indisponível · rascunho preservado':e.message})}return true;
 };
}
module.exports={createEixoApi};
