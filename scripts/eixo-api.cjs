const {OWNER}=require('./eixo-engine.cjs');
function createEixoApi({engine={run:require('./eixo-client.cjs').call},verify,campaignEngine,linkProfileProject,listProfileProjects=async()=>[]}={}){
 let check=verify; let campaigns=campaignEngine;
 return async(req,res,p)=>{
  if(p.replace(/\/$/,'')!=='/api/pulso/eixo')return false;
  const send=(s,d)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(d))};
  try{
   if(req.method!=='POST'){send(405,{});return true;}const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];if(!token){send(401,{});return true;}
   if(!check){const{initializeApp,getApps}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='eixo-api')||initializeApp({projectId:'felipedutraapps'},'eixo-api');check=t=>getAuth(app).verifyIdToken(t);}
   let u;try{u=req.pulsoVerifiedUser||await check(token)}catch{send(401,{});return true;}if(!u.uid||!u.email_verified||(!req.pulsoAccess&&u.email!==OWNER)){send(403,{});return true;}
   let raw='';for await(const b of req){raw+=b;if(Buffer.byteLength(raw)>150000){send(413,{});return true;}}
   const input=JSON.parse(raw); const profile=req.pulsoClientProfile; let data;
   if(profile&&!String(input.action).startsWith('campaign')){
    const allowed=new Set(profile.linkedProjectIds||[]);
    if(input.projectId&&!allowed.has(input.projectId))throw Error('projeto fora deste perfil');
    if(input.taskId){const task=await engine.run({action:'getTask',taskId:input.taskId});if(!allowed.has(task.project_id))throw Error('tarefa fora deste perfil');}
    if(input.reminderId){const reminder=await engine.run({action:'getReminder',reminderId:input.reminderId});if(!allowed.has(reminder.task.project_id))throw Error('lembrete fora deste perfil');}
    if((input.autoRun===true||['dispatch','setSchedule','retryExecution'].includes(input.action))&&!(await engine.run({action:'read'})).profileExecution)throw Error('execução deste perfil aguarda atualização do motor · planejamento preservado');
    input.profileId=profile.id;
    if(input.action==='addReminder')throw Error('execução e lembretes deste perfil precisam do vínculo de runtime · rascunho preservado');
   }
 if (String(input.action).startsWith('campaign')) { campaigns ||= require('./campaign-engine.cjs').createCampaignEngine(); data=campaigns.run(u.uid,input); } else { data=await engine.run(input); } if(profile&&input.action==='read'){const allowed=new Set(profile.linkedProjectIds||[]);data={...data,projects:data.projects.filter(p=>allowed.has(p.id)),tasks:data.tasks.filter(t=>allowed.has(t.project_id)),reminders:data.reminders.filter(r=>data.tasks.some(t=>allowed.has(t.project_id)&&t.id===r.task_id))};}
   // Human owner view excludes projects explicitly transferred to business profiles.
   // The engine and getTask remain intact for operational coordination and recovery.
   if(!profile&&input.action==='read'){
    const bindings=await listProfileProjects();
    const transferred=new Set(bindings.flatMap(p=>p.projectIds));
    const visibleTasks=data.tasks.filter(t=>!transferred.has(t.project_id));
    const taskIds=new Set(visibleTasks.map(t=>t.id));
    data={...data,projects:data.projects.filter(p=>!transferred.has(p.id)),tasks:visibleTasks,reminders:data.reminders.filter(r=>taskIds.has(r.task_id))};
   }
   if(profile&&input.action==='createProject'){if(!linkProfileProject)throw Error('vínculo do perfil indisponível');await linkProfileProject(profile.id,data.id);}
   send(200,data);
  }catch(e){send(409,{error:/fetch failed|ECONNREFUSED/.test(e.message)?'central temporariamente indisponível · rascunho preservado':e.message})}return true;
 };
}
module.exports={createEixoApi};
