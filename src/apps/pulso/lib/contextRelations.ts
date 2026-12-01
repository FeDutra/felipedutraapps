import {DOCK_BENCHES,type DockBenchId} from './ambienteDocks';
export type RelationProject={id:string;areaId:string;name:string;demo:boolean;canonicalRef?:string;source?:{app:string;projectId:string}};
export type RelationWork={id:string;projectId:string;name:string;benches:DockBenchId[];excludedBenches?:DockBenchId[];sources?:{app:string;projectId:string}[]};
export type ConversationLink={areaId:string;projectId:string;workId:string;benches:DockBenchId[];manual?:boolean};
export type ContextGraph={version:1;projects:RelationProject[];works:RelationWork[];links:Record<string,ConversationLink>;applied?:string[]};
export const emptyGraph=():ContextGraph=>({version:1,projects:[],works:[],links:{}});
export const graphKey=(owner:string)=>'pulso-context-relations-v1:'+encodeURIComponent(owner);
export function parseGraph(raw:string|null):ContextGraph {
 if(!raw)return emptyGraph();
 const g=JSON.parse(raw);
 if(g?.version!==1||!Array.isArray(g.projects)||!Array.isArray(g.works)||!g.links||typeof g.links!=='object')throw Error('não foi possível ler os vínculos salvos; nenhum dado foi substituído');
 for(const p of g.projects)if(!p.id||!p.areaId||typeof p.name!=='string')throw Error('projeto inválido');
 for(const w of g.works)if(!w.id||!g.projects.some((p:RelationProject)=>p.id===w.projectId)||typeof w.name!=='string'||!Array.isArray(w.benches))throw Error('trabalho inválido');
 for(const l of Object.values(g.links) as ConversationLink[])if(!l||typeof l.areaId!=='string'||typeof l.projectId!=='string'||typeof l.workId!=='string'||!Array.isArray(l.benches)||l.benches.some(b=>!Object.hasOwn(DOCK_BENCHES,b)))throw Error('vínculo inválido; dados preservados');
 return g;
}
export function validLink(g:ContextGraph,areaId:string,link:ConversationLink):ConversationLink {
 const p=g.projects.find(p=>p.id===link.projectId);
 if(link.areaId!==areaId||link.projectId&&(!p||p.areaId!==areaId))throw Error('o projeto precisa pertencer à área desta conversa');
 if(link.workId&&!g.works.some(w=>w.id===link.workId&&w.projectId===link.projectId))throw Error('o trabalho precisa pertencer ao projeto escolhido');
 return {...link,benches:[...new Set(link.benches)].filter(b=>Object.hasOwn(DOCK_BENCHES,b))};
}
export function demoGraph(g:ContextGraph,areaId:string):ContextGraph {
 const id='demo-mena-context:'+areaId;if(g.projects.some(p=>p.id===id))return g;
 return {...g,projects:[...g.projects,{id,areaId,name:'campanha de dezembro · exemplo',demo:true}],works:[...g.works,{id:id+':visual',projectId:id,name:'identidade visual da campanha',benches:['forma']},{id:id+':editorial',projectId:id,name:'sequência editorial',benches:['trama','forma']}]};
}
export function relationSummary(g:ContextGraph,session:{contextId:string;areaId:string}) {
 const l=g.links[session.contextId];if(!l)return null;
 try{validLink(g,session.areaId,l);}catch{return null;}
 const p=g.projects.find(p=>p.id===l.projectId),w=g.works.find(w=>w.id===l.workId);
 return {areaId:session.areaId,project:p?{id:p.id,name:p.name,demo:p.demo}:null,work:w?{id:w.id,name:w.name}:null,benches:l.benches};
}
export function relationMessage(g:ContextGraph,session:{contextId:string;areaId:string},text:string){
 const ref=relationSummary(g,session);
 const catalog=g.projects.filter(p=>p.areaId===session.areaId);
 const contract='[ORGANIZAÇÃO PROATIVA · opcional]\nQuando a conversa identificar claramente um projeto/trabalho deste catálogo, acrescente ao final uma única tag <pulso-context> com JSON {contextId,base,projectId,workId,benches}. Use os IDs existentes; não invente, não altere interlocutora nem despache. Ambiguidade: não marcar. Escolhas manuais prevalecem. Contexto: '+JSON.stringify({contextId:session.contextId,base:JSON.stringify(g.links[session.contextId]||null),projects:catalog,works:g.works.filter(w=>catalog.some(p=>p.id===w.projectId)),benches:Object.keys(DOCK_BENCHES)})+'\n[/ORGANIZAÇÃO PROATIVA]\n\n';
 if(!ref)return contract+text;
 return contract+'[CONTEXTO VINCULADO À CONVERSA · referências locais fornecidas pelo usuário]\n'+JSON.stringify(ref)+'\nBancadas são vínculos, não destinatários. Não despachar automaticamente. Esta referência não muda o projeto aberto em uma bancada nem autoriza edição sem alvo/revisão. Projeto demonstrativo não é trabalho real.\n[FIM DO CONTEXTO VINCULADO]\n\n'+text;
}

/** Register a loaded artifact, not a dock visit. The node is pinned to the bench. */
export function observeWork(g:ContextGraph,node:{contextId:string;areaId:string},binding:{app:string;contextId:string;projectId?:string;name?:string;revision?:string}) {
 if(binding.contextId!==node.contextId||!binding.projectId||!binding.revision||!Object.hasOwn(DOCK_BENCHES,binding.app))return g;
 const bench=binding.app as DockBenchId,source={app:bench,projectId:binding.projectId};
 let work=g.works.find(w=>w.sources?.some(s=>s.app===bench&&s.projectId===binding.projectId)&&g.projects.some(p=>p.id===w.projectId&&p.areaId===node.areaId));
 const link=g.links[node.contextId];
 if(!work&&link?.workId&&link.areaId===node.areaId){const selected=g.works.find(w=>w.id===link.workId);if(selected&&!selected.sources?.some(s=>s.app===bench&&s.projectId!==binding.projectId))work=selected;}
 if(work?.excludedBenches?.includes(bench))return g;
 let next=g;
 if(!work){
  const id='artifact:'+encodeURIComponent(node.areaId)+':'+bench+':'+encodeURIComponent(binding.projectId);
  const project=g.projects.find(p=>p.id===id)||{id,areaId:node.areaId,name:binding.name||binding.projectId,demo:false,source};
  work={id:id+':work',projectId:id,name:binding.name||binding.projectId,benches:[bench],sources:[source]};
  next={...g,projects:g.projects.some(p=>p.id===id)?g.projects:[...g.projects,project],works:[...g.works,work]};
 }else if(!work.benches.includes(bench)||!work.sources?.some(s=>s.app===bench&&s.projectId===binding.projectId)){
  work={...work,benches:[...new Set([...work.benches,bench])],sources:[...(work.sources||[]).filter(s=>!(s.app===bench&&s.projectId===binding.projectId)),source]};
  next={...g,works:g.works.map(w=>w.id===work!.id?work!:w)};
 }
 if(!link?.manual&&(!link?.projectId||link.workId===work.id)){
  const newLink={areaId:node.areaId,projectId:work.projectId,workId:work.id,benches:work.benches};
  if(JSON.stringify(link)!==JSON.stringify(newLink))next={...next,links:{...next.links,[node.contextId]:newLink}};
 }
 return next;
}
export function setWorkBenches(g:ContextGraph,id:string,benches:DockBenchId[]):ContextGraph {
 return {...g,links:Object.fromEntries(Object.entries(g.links).map(([key,l])=>[key,l.workId===id&&!l.manual?{...l,benches}:l])),works:g.works.map(w=>w.id===id?{...w,benches,excludedBenches:[...new Set([...(w.excludedBenches||[]),...w.benches.filter(b=>!benches.includes(b))])].filter(b=>!benches.includes(b))}:w)};
}

export function applyAgentRelation(g:ContextGraph,node:{contextId:string;areaId:string},requestId:string,text:string):ContextGraph {
 if(!requestId||g.applied?.includes(requestId))return g;
 const matches=[...text.matchAll(/<pulso-context>([\s\S]*?)<\/pulso-context>/g)];if(matches.length!==1)return g;
 try{
  const p=JSON.parse(matches[0][1]),current=g.links[node.contextId];
  if(current?.manual||p.contextId!==node.contextId||p.base!==JSON.stringify(current||null)||!Array.isArray(p.benches)||p.benches.some((b:string)=>!Object.hasOwn(DOCK_BENCHES,b)))return g;
  if(typeof p.projectId!=='string'||typeof p.workId!=='string')return g;
  const link=validLink(g,node.areaId,{areaId:node.areaId,projectId:p.projectId,workId:p.workId,benches:p.benches});
  return {...g,links:{...g.links,[node.contextId]:link},applied:[...(g.applied||[]),requestId]};
 }catch{return g;}
}
export function stripAgentRelation(text:string){return text.replace(/<pulso-context>[\s\S]*?<\/pulso-context>/g,'').trim();}
