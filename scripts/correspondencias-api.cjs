// Private draft adapter: no contacts, publish, schedule or send operations exposed.
const fs=require('node:fs'),crypto=require('node:crypto');
const CONFIG='/root/.openclaw/secrets/pulso-mautic-pilot.env';
const MANIFEST='/root/.openclaw/workspace/data/correspondencias-mautic-v1.json';
const ACCOUNT='felipemachadodutra@gmail.com';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const revision=e=>crypto.createHash('sha256').update(JSON.stringify([e.id,e.subject,e.plainText,e.customHtml,e.isPublished,e.dateModified])).digest('hex');
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(body){return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;max-width:580px;margin:40px auto;padding:24px;line-height:1.7">'+escape(body).replace(/\n/g,'<br>').replace('https://musicaocre.com.br/','<a href="https://musicaocre.com.br/">musicaocre.com.br</a>')+'<p><a href="{unsubscribe_url}">sair das correspondências</a></p></body></html>';}
async function mautic(route,method='GET',body){
 const env=require('node:util').parseEnv(fs.readFileSync(CONFIG,'utf8'));
 const address=require('node:child_process').execFileSync('docker',['inspect','-f','{{(index .NetworkSettings.Networks "pulso-autoresponder-pilot_pilot").IPAddress}}','pulso-autoresponder-pilot-web-1'],{encoding:'utf8',timeout:5000}).trim();
 if(!/^172\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(address))fail('rede privada do motor não confirmada',503);
 const r=await fetch('http://'+address+'/api/'+route,{method,headers:{Authorization:'Basic '+Buffer.from('pulso_api:'+env.MAUTIC_ADMIN_PASSWORD).toString('base64'),'content-type':'application/json','X-Forwarded-Proto':'https','X-Forwarded-Prefix':'/correspondencias'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
 const d=await r.json();if(!r.ok)fail('motor indisponível ou rascunho recusado',502);return d;
}
function verifier(){const {getApps,initializeApp}=require('firebase-admin/app'),{getAuth}=require('firebase-admin/auth');const app=getApps().find(a=>a.name==='correspondencias')||initializeApp({projectId:'felipedutraapps'},'correspondencias');return token=>getAuth(app).verifyIdToken(token);}
function createCorrespondenciasApi({verify,engine=mautic,manifest=()=>JSON.parse(fs.readFileSync(MANIFEST,'utf8'))}={}){
 let check=verify,writing=false;
 return async(req,res,pathname)=>{
  if(pathname.replace(/\/$/,'')!=='/api/pulso/vinculo/correspondencias')return false;
  const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
  try{
   if(req.method!=='POST')fail('método indisponível',405);
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token)fail('entre na sua conta',401);
   check||=verifier();let u;try{u=await check(token);}catch{fail('sessão não confirmada',401);}
   if(u?.email!==ACCOUNT||!u.email_verified||!u.uid)fail('campanha pessoal de Fe',403);
   let size=0,parts=[];for await(const p of req){size+=p.length;if(size>24000)fail('conteúdo acima do limite',413);parts.push(p);}let input;try{input=JSON.parse(Buffer.concat(parts));}catch{fail('pedido inválido');}
   if(!['read','save'].includes(input.action))fail('somente leitura e revisão de rascunho',405);
   const m=manifest();
   async function read(){const [a,b]=await Promise.all([engine('emails/'+m.emailId),engine('campaigns/'+m.campaignId)]);const e=a.email,c=b.campaign;const events=Object.values(c.events||{});if(e.isPublished||c.isPublished)fail('campanha não está mais em rascunho; edição interrompida',409);const event=events.find(x=>x.type==='email.send'&&Number(x.properties?.email)===m.emailId);if(!event||Number(event.triggerInterval)!==1||event.triggerIntervalUnit!=='h'||event.triggerMode!=='interval')fail('sequência divergente do contrato de uma hora',409);return {name:'CORRESPONDÊNCIAS',engine:'Mautic',emailId:e.id,campaignId:c.id,revision:revision(e),subject:e.subject,body:e.plainText,state:'draft',waitHours:1,entry:'inscrição confirmada',confirmation:{subject:'inscrição confirmada · correspondência',body:'você está inscrito. a próxima correspondência chega por aqui.',source:'Correspondência existente · preservada'},activation:'pendente de revisão; ponte de entrada, entrega e agendamento não ativados',site:'https://musicaocre.com.br/'};}
   if(input.action==='read'){send(200,await read());return true;}
   if(writing)fail('revisão em andamento',409);writing=true;
   try{
    const before=await read();if(input.revision!==before.revision)fail('o rascunho mudou; releia antes de salvar',409);
    if(typeof input.subject!=='string'||!input.subject.trim()||input.subject.length>250||typeof input.body!=='string'||!input.body.trim()||input.body.length>10000)fail('assunto ou mensagem inválidos');
    if(!input.body.includes('https://musicaocre.com.br/'))fail('preserve o endereço do site Música Ocre');
    await engine('emails/'+m.emailId+'/edit','PATCH',{subject:input.subject,plainText:input.body,customHtml:html(input.body),isPublished:false});
    send(200,await read());
   }finally{writing=false;}
  }catch(e){send(e.status||503,{error:e.status?e.message:'motor ainda indisponível'});}return true;
 };
}
module.exports={createCorrespondenciasApi,mautic,html,revision};
