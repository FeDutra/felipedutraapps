// Editorial working drafts. Sources remain references, never copies of client databases.
const {randomUUID}=require('node:crypto');
const demoProject=require('../src/apps/pulso/lib/demoProject.json');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const text=(v,max=160)=>{if(typeof v!=='string'||v.length>max)fail('texto inválido');return v;};
const date=v=>{text(v,16);if(v&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))fail('data e hora inválidas');if(v){const d=new Date(v+':00-03:00');if(!Number.isFinite(+d)||new Date(+d-10800000).toISOString().slice(0,16)!==v)fail('data e hora inválidas');}return v;};
const blankItem=(title='nova pauta')=>({id:randomUUID(),title,text:'',campaign:'',objective:'',audience:'',format:'post',channel:'instagram',profileId:'',plannedAt:'',sourceUrl:'',revision:1,status:'draft',approval:null,variants:[],assets:[],briefs:[]});
function empty(mode){return {schema:'pulso.trama.v2',mode,revision:0,items:[],receipts:[],events:[],requests:{}};}
function invalidate(i){i.revision++;i.approval=null;i.status='draft';}
function apply(board,input,actor){
 const b=structuredClone(board),op=input.op,args=input.args||{};
 if(b.items.length>500)fail('limite de pautas desta bancada atingido');
 const event={id:input.requestId,op,actor,at:new Date().toISOString()};
 const get=()=>{const item=b.items.find(x=>x.id===args.id);if(!item)fail('pauta não encontrada',404);return item};
 if(op==='create'){const i=blankItem(text(args.title||'nova pauta'));if(args.profileId)i.profileId=text(args.profileId);if(args.plannedAt)i.plannedAt=date(args.plannedAt);if(args.campaign)i.campaign=text(args.campaign);if(b.mode==='demo'&&b.project)i.demoProjectId=b.project.id;b.items.push(i);event.itemId=i.id;}
 else if(op==='demo.project'){
  if(b.mode!=='demo')fail('projeto demonstrativo só pode existir na demonstração');
  if(b.project?.id===demoProject.id)return b;
  b.project={id:demoProject.id,name:demoProject.name,profileId:demoProject.profile.id,handle:demoProject.profile.handle,demonstration:true};
  const start=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  for(const [index,[title,body,state]] of demoProject.contents.entries()){
   const i=blankItem(title);i.text=body;i.campaign=b.project.name;i.profileId='demo-left';i.objective=demoProject.objective;i.audience=demoProject.audience;i.status=state;i.demoProjectId=b.project.id;i.demoArtwork=index;
   const day=new Date(start+'T12:00:00-03:00');day.setUTCDate(day.getUTCDate()+index*2);i.plannedAt=day.toISOString().slice(0,10)+'T18:00';
   if(state==='approved')i.approval={revision:i.revision,actor,at:event.at};b.items.push(i);
  }
 }
 else if(op==='demo.seed'){
  if(b.mode!=='demo')fail('exemplo permitido somente na demonstração');
  if(b.items.length)fail('demonstração já contém trabalho; nada foi sobrescrito',409);
  for(const [title,body,state] of [['três maneiras de contar a mesma cena','Como o enquadramento muda o que uma cena conta?','draft'],['antes e depois de uma composição','Uma mudança de escala altera o foco e a leitura. Qual versão comunica melhor?','review'],['convite para a oficina','Uma oficina fictícia para explorar narrativa visual. Conteúdo demonstrativo, sem inscrição real.','approved']]){
   const i=blankItem(title);i.text=body;i.campaign='Oficina de narrativa visual · demonstração';i.objective='explorar narrativa visual';i.audience='pessoas interessadas em criação';i.status=state;if(state==='approved')i.approval={revision:i.revision,actor,at:event.at};b.items.push(i);
  }
 }
 else if(op==='import.local'){
  if(b.mode!=='work'||!Array.isArray(args.drafts)||args.drafts.length>100)fail('importação inválida');
  for(const d of args.drafts){text(d.id);if(b.items.some(x=>x.legacyId===d.id))continue;const i=blankItem(text(d.title));i.text=text(d.text,20000);i.channel=text(d.channel,80);i.plannedAt=d.plannedDate?date(d.plannedDate+'T09:00'):'';i.legacyId=d.id;b.items.push(i);}
 }
 else if(op==='item.patch'){
  const i=get();const allowed=['title','text','campaign','objective','audience','format','channel','profileId','plannedAt','sourceUrl'];
  if(!args.patch||typeof args.patch!=='object'||Object.keys(args.patch).some(k=>!allowed.includes(k)))fail('campo editorial indisponível');
  const old=JSON.stringify(i);for(const [k,v]of Object.entries(args.patch)){if(k==='plannedAt')i[k]=date(v);else if(k==='sourceUrl'){text(v,1500);if(v&&new URL(v).protocol!=='https:')fail('fonte precisa de HTTPS');i[k]=v;}else i[k]=text(v,k==='text'?20000:k==='objective'||k==='audience'?2000:160);}
  if(JSON.stringify(i)!==old)invalidate(i);event.itemId=i.id;
 }
 else if(op==='review'){const i=get();if(!i.title.trim()||!i.text.trim())fail('preencha título e texto antes da revisão');i.status='review';i.approval=null;event.itemId=i.id;}
 else if(op==='approve'){const i=get();if(i.status!=='review')fail('encaminhe a pauta para revisão primeiro');i.approval={revision:i.revision,actor,at:event.at};i.status='approved';event.itemId=i.id;}
 else if(op==='variant.save'){
  const i=get();const channel=text(args.channel,80);if(!channel.trim())fail('informe o canal');const content=text(args.text,20000);const id=args.variantId;
  const old=id?i.variants.find(v=>v.id===id):null;if(id&&!old)fail('variante não encontrada',404);
  const v={id:old?.id||randomUUID(),channel,text:content};i.variants=[...i.variants.filter(x=>x.id!==v.id),v];invalidate(i);event.itemId=i.id;
 }
 else if(op==='asset.link'){
  const i=get(),a=args.asset;if(!a||typeof a!=='object')fail('referência inválida');for(const k of ['path','name','projectId','revision','sha256','mime'])text(a[k],k==='path'?1000:200);if(!/^[a-f0-9]{64}$/.test(a.sha256))fail('hash de origem inválido');
  i.assets=[...i.assets.filter(x=>x.path!==a.path),{path:a.path,name:a.name,projectId:a.projectId,revision:a.revision,sha256:a.sha256,mime:a.mime,source:'studio-arca'}];invalidate(i);event.itemId=i.id;
 }
 else if(op==='asset.unlink'){const i=get();if(!i.assets.some(a=>a.path===args.path))fail('peça não encontrada',404);i.assets=i.assets.filter(a=>a.path!==args.path);invalidate(i);event.itemId=i.id;}
 else if(op==='performance.brief'){
  const m=args.source;if(!m||!['stories','roteiro','email','whatsapp'].includes(args.format)||args.app!=='verbo')fail('desdobramento inválido');
  let i=b.items.find(x=>x.sourceUrl===m.url);if(!i){i=blankItem((m.caption||'publicação Instagram').slice(0,120));i.profileId=args.profileId;i.text=m.caption;i.sourceUrl=m.url;b.items.push(i);}
  i.briefs.push({id:randomUUID(),app:'verbo',itemRevision:i.revision,at:event.at,status:'prepared',instruction:`Adaptar para ${args.format}. Origem: ${m.url} · @${args.handle} · mídia ${m.id}.
Texto de origem: ${m.caption}
Métricas acumuladas na coleta ${args.observedAt}: ${JSON.stringify(m.metrics)}. Destaque não implica aceleração.
Preservar intenção, autoria e contexto. Devolver revisão e referências na ARCA à pauta ${i.id}; TRAMA distribui em redes sociais, VÍNCULO recebe proposta para e-mail/WhatsApp. Não publicar nem enviar automaticamente.`});event.itemId=i.id;
 }
 else if(op==='brief.prepare'){
  const i=get();if(!['verbo','forma','ritmo','eco'].includes(args.app))fail('ofício inválido');
  i.briefs.push({id:randomUUID(),app:args.app,itemRevision:i.revision,at:event.at,status:'prepared',instruction:`Produzir para TRAMA: ${i.title}\nCampanha: ${i.campaign}\nObjetivo: ${i.objective}\nPúblico: ${i.audience}\nFormato: ${i.format}\nCanal: ${i.channel} · perfil: ${i.profileId||'não definido'}\nTexto: ${i.text}\nDevolver projeto, revisão e referência na ARCA para a pauta ${i.id}. Não publicar.`});event.itemId=i.id;
 }
 else if(op==='simulate'){
  const i=get();if(b.mode!=='demo')fail('simulação apenas no modo demonstração');if(i.approval?.revision!==i.revision)fail('esta revisão ainda não está aprovada');if(!i.plannedAt)fail('defina data e hora propostas');
  b.receipts.push({id:randomUUID(),requestId:input.requestId,itemId:i.id,itemRevision:i.revision,kind:'simulation',status:args.fail?'failed':'simulated',at:event.at,plannedAt:i.plannedAt,message:args.fail?'falha demonstrativa · nenhum envio realizado':'agendamento simulado · nenhum envio realizado'});event.itemId=i.id;
 }
 else fail('operação indisponível');
 b.revision++;b.events.push(event);return b;
}
module.exports={empty,apply,fail,date};
