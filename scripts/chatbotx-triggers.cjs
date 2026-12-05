const crypto=require('node:crypto');
const EVENTS=['newContact','conversationTransferredToHuman','contactCommentedOnPost','contactFirstCommentedOnPost'];
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function createTriggerAdapter({api,getFlow,journal,locks}){
 const project=(t,b)=>{if(t.workspaceId!==b.workspaceId||!/^\d+$/.test(t.id))fail('gatilho fora do contexto',403);return {id:t.id,name:t.name,active:t.active,conditions:t.conditions,actions:t.actions,contextId:b.contextId,revision:hash(t)};};
 async function get(b,id){if(!/^\d{1,24}$/.test(id||''))fail('gatilho inválido');const t=await api(b,'triggers/'+id);project(t,b);return t;}
 return async(b,x)=>{
  if(x.action==='triggerGet')return project(await get(b,x.triggerId),b);
  if(x.action==='triggers'){await getFlow(b,x.flowId);let rows=[],pageCount=1;for(let page=1;page<=pageCount;page++){const r=await api(b,'triggers?perPage=50&page='+page);if(!Array.isArray(r.data)||r.pageCount>20)fail('catálogo de gatilhos inválido ou acima do limite desta vista',502);rows.push(...r.data);pageCount=r.pageCount;}return {triggers:rows.filter(t=>t.actions?.some(a=>a.type==='startAnotherFlow'&&a.flowId===x.flowId)).map(t=>project(t,b)),pageCount};}
  if(!['triggerCreate','triggerSave'].includes(x.action))fail('operação de gatilho indisponível');
  if(!EVENTS.includes(x.event)||! /^[a-zA-Z0-9_-]{8,120}$/.test(x.requestId||''))fail('evento ou pedido inválido');await getFlow(b,x.flowId);
  const key=b.contextId+':'+x.requestId,db=journal(),prior=db.prepare('SELECT * FROM commands WHERE id=?').get(key),fingerprint=hash(x);if(prior){if(prior.hash!==fingerprint)fail('pedido já existe com outro conteúdo',409);if(prior.state==='done')return JSON.parse(prior.result);fail('gatilho com resultado incerto · consultar antes de repetir',409);}
  if(locks.has(b.workspaceId))fail('há gravação neste contexto',409);locks.add(b.workspaceId);
  try{let t;
   if(x.action==='triggerSave'){t=await get(b,x.triggerId);if(project(t,b).revision!==x.revision)fail('gatilho mudou · preserve a edição e atualize',409);if(t.active)fail('gatilho ativo não é editável neste corte',409);if(t.conditions.length!==1||!EVENTS.includes(t.conditions[0].type)||t.actions.length!==1||t.actions[0].type!=='startAnotherFlow'||t.actions[0].flowId!==x.flowId)fail('gatilho avançado preservado · editor específico necessário',409);}
   else if(typeof x.name!=='string'||!x.name.trim()||x.name.length>200)fail('nome de gatilho inválido');
   db.prepare('INSERT INTO commands VALUES(?,?,?,NULL)').run(key,fingerprint,'pending');
   if(!t){t=await api(b,'triggers','POST',{name:x.name.trim(),folderId:null},x.requestId);project(t,b);db.prepare('UPDATE commands SET result=? WHERE id=?').run(JSON.stringify({triggerId:t.id,operation:'triggerCreate'}),key);await api(b,'triggers/'+t.id+'/settings','PATCH',{active:false},x.requestId+'-inactive');t=await get(b,t.id);if(t.active)fail('motor não confirmou gatilho inativo',502);}
   const condition={...(x.action==='triggerSave'?{id:t.conditions[0].id}:{}),type:x.event,...(x.event.includes('CommentedOnPost')?{sourceId:null,value:{scope:'any',channelPostIds:[]}}:{})};
   await api(b,'triggers/'+t.id,'PUT',{conditions:[condition],actions:[{type:'startAnotherFlow',flowId:x.flowId}]},x.requestId+'-content');const result=project(await get(b,t.id),b);if(result.active)fail('gatilho mudou de estado · não repetir',502);db.prepare('UPDATE commands SET state=?,result=? WHERE id=?').run('done',JSON.stringify(result),key);return result;
  }finally{locks.delete(b.workspaceId);}
 };
}
module.exports={createTriggerAdapter,EVENTS};
