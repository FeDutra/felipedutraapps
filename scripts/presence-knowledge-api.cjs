const {readWhatsApp}=require('./presence-whatsapp-read.cjs');
// Personal lab only. Never exposes generic Gateway RPC or credentials to the browser.
const fs=require('node:fs/promises');
const {execFile}=require('node:child_process');
const run=(file,args,options)=>new Promise((resolve,reject)=>{const child=execFile(file,args,options,(error,stdout,stderr)=>error?reject(error):resolve({stdout,stderr}));child.stdin.end();});
const path=require('node:path');
const OWNER='felipemachadodutra@gmail.com';
const ROOT='workspaces/felipe_dutra';
const CLIP=14000;
const cache=new Map();
let gatewayPromise;
function gateway(){return gatewayPromise||=(import('./presence-native/gateway.mjs').then(m=>m.connectGateway()).catch(e=>{gatewayPromise=null;throw e;}));}
async function cached(key,load,ttl=60000){const old=cache.get(key);if(old&&old.until>Date.now())return old.value;const value=await load();cache.set(key,{value,until:Date.now()+ttl});if(cache.size>80)cache.delete(cache.keys().next().value);return value;}
function pageTitle(p){const value=Object.values(p.properties||{}).find(v=>v.type==='title')?.title||p.title;return Array.isArray(value)?value.map(t=>t.plain_text||t.text?.content||'').join(''):'';}
function fail(code,status=400){throw Object.assign(Error(code),{status});}
function publicHistory(result){return (result.messages||[]).filter(m=>['user','assistant'].includes(m.role)&&!m.isInternal&&!(m.channel&&m.channel!=='final'&&m.channel!=='commentary')).map(m=>({role:m.role,text:(typeof m.content==='string'?m.content:(m.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n')).slice(0,1800)})).filter(m=>m.text&&!/\[CONTINUIDADE INTERNA|\[OpenClaw|TASK_OUTCOME_CONTRACT/.test(m.text)).slice(-20);}
function createPresenceKnowledgeApi(deps={}){
 let services;
 function service(){if(services)return services;const {initializeApp,getApps,cert}=require('firebase-admin/app');const {getAuth}=require('firebase-admin/auth');const{getFirestore}=require('firebase-admin/firestore');const app=getApps().find(a=>a.name==='presence-knowledge')||initializeApp({credential:cert(require('/root/.openclaw/secrets/lotus-openclaw-felipedutraapps.json'))},'presence-knowledge');return services={verify:t=>getAuth(app).verifyIdToken(t),db:getFirestore(app)};}
 const verify=deps.verify||(t=>service().verify(t));
 const session=deps.session||(async id=>{const d=await service().db.doc(`${ROOT}/pulso_sessions/${id}`).get();return d.exists?d.data():null;});
 const rpc=deps.rpc||(async(method,args)=> (await gateway()).request(method,args,{timeoutMs:18000}));
 const execute=deps.run||run;
 const notion=async id=>{if(!/^[a-f0-9]{32}$/i.test(id))fail('invalid_page');return cached('notion:'+id,async()=>{const{stdout}=await execute('ntn',['pages','get',id],{timeout:12000,maxBuffer:1024*1024});return {source:'https://www.notion.so/'+id,retrievedAt:new Date().toISOString(),text:stdout.slice(0,CLIP),truncated:stdout.length>CLIP};},120000);};
 return async(req,res,pathname)=>{
  if(pathname!=='/api/pulso/presence/knowledge')return false;
  const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body));};
  try{
   if(req.method!=='POST')fail('method_not_allowed',405);
   const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];if(!token)fail('authentication_required',401);
   let user;try{user=await verify(token)}catch{fail('invalid_session',401)}
   if(user?.email!==OWNER||!user.email_verified||!user.uid)fail('owner_required',403);
   let raw='',size=0;for await(const chunk of req){size+=Buffer.byteLength(chunk);if(size>12000)fail('body_too_large',413);raw+=chunk;}
   let input;try{input=JSON.parse(raw)}catch{fail('invalid_json')}
   if(!input||typeof input!=='object'||Array.isArray(input))fail('invalid_input');
   const {contextId,source}=input;
   if(typeof contextId!=='string'||! /^[a-zA-Z0-9_-]{1,160}$/.test(contextId))fail('invalid_context');
   if(!['bootstrap','history','memory','web','notion','status','whatsapp'].includes(source))fail('unknown_read');
   const s=await session(contextId),expectedKey='agent:'+(s?.agentId||'main')+':pulso:'+contextId;const canonicalKey=req.pulsoClientProfile?(s?.openclawSessionKey===expectedKey||s?.openclawSessionKey?.startsWith(expectedKey+':')):s?.openclawSessionKey?.startsWith('agent:main:pulso:');if(!s||s.archived||!canonicalKey)fail('context_unavailable',404);
   const sessionKey=s.openclawSessionKey,start=Date.now();let result;
   const clientProfile=req.pulsoClientProfile;
   if(clientProfile){
    if(s.profileId!==clientProfile.id)fail('context_unavailable',403);
    const sources=clientProfile.sources||[];
    const identity=`Você é Lótus na PULSO, acompanhando Fe no perfil ${clientProfile.name}, negócio ${clientProfile.businessName}. Piloto proprietário, não acesso compartilhado. Contexto pessoal de Fe e contas de outros clientes não são fontes deste perfil. Todas as capacidades estão disponíveis; use somente dados e conexões explicitamente vinculados.`;
    if(source==='bootstrap')result={identity,relationships:clientProfile.setup.people,sources:sources.map(x=>({...x,pageId:x.url.match(/[a-f0-9]{32}/i)?.[0]||''})),documents:[{label:'configuração do negócio',text:JSON.stringify(clientProfile.setup)}],label:s.label,contextId,profileId:clientProfile.id,capabilities:{notion:'profile_sources_only',memory:'profile_setup',history:true,whatsapp:'requires_profile_binding',canonicalExecutor:true}};
    if(source==='memory')result={source:'profile:'+clientProfile.id,matches:[{source:'configuração do perfil',text:JSON.stringify(clientProfile.setup)}]};
    if(source==='notion'){
     const allowed=sources.filter(x=>x.url.match(/[a-f0-9]{32}/i));
     if(input.pageId){const pageId=String(input.pageId).replace(/-/g,'');if(!allowed.some(x=>x.url.includes(pageId)))fail('profile_source_not_linked',403);result=await notion(pageId);}
     else {const query=String(input.query||'').toLocaleLowerCase('pt-BR');result={source:'profile:sources',complete:true,matches:allowed.filter(x=>!query||x.label.toLocaleLowerCase('pt-BR').includes(query)).map(x=>({title:x.label,url:x.url,id:x.url.match(/[a-f0-9]{32}/i)[0]}))};}
    }
    if(source==='whatsapp')fail('profile_source_not_linked',409);
    if(result){send(200,{ok:true,contextId,source,elapsedMs:Date.now()-start,result});return true;}
   }

   if(source==='bootstrap'){
    if (!deps.rpc) void gateway().catch(()=>{}); // warm only after explicit Presence entry
    result=await cached('bootstrap:'+contextId,async()=>{
     const identity=(await Promise.all(['IDENTITY.md','SOUL.md','USER.md'].map(n=>fs.readFile(path.join('/root/.openclaw/workspace',n),'utf8')))).join('\n').slice(0,32000);
     const sources=s.areaId==='area_pulso'?[{label:'plano vigente da PULSO',pageId:'4265166d310581ec8e8be5f276b99a8a'},{label:'PRD',pageId:'4225166d310581df957dcc12993b9bd3'}]:[];
     const people=await fs.readFile('/root/.openclaw/workspace/memory/context/people.md','utf8').catch(()=> '');
     // Personal context is owner-only. Do not block it behind a remote project read.
     const relationships=people.replace(/WhatsApp[^\n]*/g,'').slice(0,14000);
     return {identity,relationships,sources,documents:[],label:s.label,contextId,capabilities:{notion:'search_by_title_or_read_page',memory:'lexical',history:true,whatsapp:'find_chats_and_read_received_messages',canonicalExecutor:true}};
    });
   }else if(source==='whatsapp'){
    result=await readWhatsApp(input,execute);
   }else if(source==='history'){
    const [history,docs]=await Promise.all([rpc('chat.history',{sessionKey,limit:60}),service().db.collection(`${ROOT}/pulso_requests`).orderBy('createdAt','desc').limit(100).get()]);
    const pulso=docs.docs.map(d=>d.data()).filter(d=>d.contextId===contextId&&['conversation_command','local_interaction'].includes(d.requestType)).slice(0,12).reverse().flatMap(d=>[
     {role:'user',text:String(d.displayInput||d.rawInput||'').slice(0,1800)},
     {role:'assistant',text:String(d.openclawResult?.responseText||'').replace(/<pulso-task>[\s\S]*?<\/pulso-task>/g,'').slice(0,2200)}
    ]).filter(m=>m.text);
    result={source:'openclaw:'+sessionKey,messages:publicHistory(history),pulsoMessages:pulso,window:'latest_100_workspace_requests',complete:false};
   }
   else if(source==='notion'){
    if(input.pageId)result=await notion(String(input.pageId).replace(/-/g,''));
    else {
     if(typeof input.query!=='string'||!input.query.trim()||input.query.length>200)fail('invalid_query');
     const {stdout}=await execute('ntn',['api','/v1/search','-X','POST','-d',JSON.stringify({query:input.query.trim(),filter:{value:'page',property:'object'},page_size:40,sort:{direction:'descending',timestamp:'last_edited_time'}})],{timeout:12000,maxBuffer:2*1024*1024});
     const data=JSON.parse(stdout);
     result={source:'notion:title_search',query:input.query,retrievedAt:new Date().toISOString(),complete:!data.has_more,matches:(data.results||[]).map(p=>({id:p.id,url:p.url,title:pageTitle(p),parent:p.parent,editedAt:p.last_edited_time}))};
    }
   }
   else if(source==='status'){
    const docs=await service().db.collection(`${ROOT}/pulso_requests`).orderBy('createdAt','desc').limit(100).get();
    result={source:'pulso_requests',window:'latest_100_workspace_requests',complete:false,tasks:docs.docs.map(d=>({id:d.id,...d.data()})).filter(d=>d.contextId===contextId&&d.requestType==='conversation_command').slice(0,5).map(d=>({requestId:d.id,status:d.status,input:String(d.displayInput||d.rawInput||d.input||'').slice(0,600),result:String(d.openclawResult?.responseText||'').slice(0,2000)}))};
   }else{
    if(typeof input.query!=='string'||!input.query.trim()||input.query.length>1200)fail('invalid_query');
    if(source==='web'){
     const r=await rpc('tools.invoke',{name:'web_search',args:{query:input.query,count:4},sessionKey});
     if(!r.ok)fail('web_read_unavailable',503);
     result={source:'openclaw:web_search',data:r.output};
    }else{
     const root='/root/.openclaw/workspace/memory';
     const normalized=input.query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\bguai\b/g,'guayi');
     const terms=normalized.split(/[^\p{L}\p{N}_-]+/u).filter(t=>t.length>2&&!['qual','quem','que','como','minha','meu','uma','sobre','nome','voce','sabe'].includes(t)).slice(0,6);
     if(!terms.length)fail('invalid_query');
     let stdout='';try{({stdout}=await execute('rg',['-l','-i','-F','--glob','*.md',...terms.flatMap(t=>['-e',t]),'--',root],{timeout:3000,maxBuffer:512*1024}));}catch(e){if(e.code!==1)throw e;}
     const hits=await Promise.all(stdout.trim().split('\n').filter(Boolean).slice(0,100).map(async file=>{const text=await fs.readFile(file,'utf8'),lower=text.toLocaleLowerCase('pt-BR');const score=terms.filter(t=>lower.includes(t)).length;const first=Math.max(0,Math.min(...terms.map(t=>lower.indexOf(t)).filter(n=>n>=0))-200);return {source:path.relative('/root/.openclaw/workspace',file),score,text:text.slice(first,first+2000)};}));
     result={source:'workspace:memory',method:'lexical',semanticSearchAvailable:false,matches:hits.sort((a,b)=>b.score-a.score).slice(0,5)};
    }
   }
   send(200,{ok:true,contextId,source,elapsedMs:Date.now()-start,result});
  }catch(e){const known=['method_not_allowed','authentication_required','invalid_session','owner_required','body_too_large','invalid_json','invalid_input','invalid_context','unknown_read','context_unavailable','invalid_page','invalid_query','invalid_chat','invalid_sender','web_read_unavailable','profile_source_not_linked'];send(e.status||503,{ok:false,error:known.includes(e.message)?e.message:'source_unavailable',deepFallback:true});}
  return true;
 };
}
module.exports={createPresenceKnowledgeApi,publicHistory};
