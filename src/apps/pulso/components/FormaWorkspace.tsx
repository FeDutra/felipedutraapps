'use client';
import {workbenchFetch as fetch} from '@/apps/pulso/services/workbenchTransport';

import {StudioSourceLibrary} from './StudioSourceLibrary';
import {listStudioSources,type StudioSource} from '../services/studioLibrary';
import React,{useEffect,useRef,useState} from 'react';
import {parseFormaCatalog,formaQueueStatus,type FormaCatalog} from '../lib/formaWorkspace';
import {requestRevision,type RevisionRequest,parseMiniappDocument} from '../lib/miniappReview';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
import {FormaTabs,FormaFolderGrid,FormaThumbnail,FORMA_FOLDERS,formaStudyHtml,type FormaMode,type FormaFolder} from './FormaBrowser';
import {MiniappHeader,MiniappExpand} from './MiniappHeader';
import {ProductionBench} from './ProductionBench';
import {MiniappReview} from './MiniappReview';
import {FolderOpen,Plus} from 'lucide-react';
import {FormaWebDesk} from './FormaWebDesk';
import {FormaDesk} from './FormaDesk';
import type {WorkspaceQueue,WorkspaceRead} from '../lib/workspaceEdits';
import {FormaCreation,type CreationHandoff} from './FormaCreation';
import type {MesaArtifact} from './MesaPanel';

type Draft={text:string;id:string};
type Receipt={id:string;requestId:string;pageId:string;status?:string};
type Version={id:string;number:number;label:string;createdAt:number};
interface Props {
 ambiente?:string;
 onQueueEdit?:WorkspaceQueue;onReadEdit?:WorkspaceRead;onRegisterLeave?:(g:null|(()=>Promise<boolean>))=>void;
 contextId:string;
 startCreation?:boolean;
 expanded?:boolean;
 onExpand?:()=>void;
 onClose:()=>void;
 onPrepareCreation:(handoff:CreationHandoff)=>void;
 onBrowseHome:()=>void;
 onOpenResult:(artifact:MesaArtifact)=>void;
 onRequestRevision:(request:RevisionRequest)=>Promise<{id:string;requestId:string}>;
 onReadRequest:(id:string)=>Promise<string>;
 mesaVisible:boolean;
 requestedSource?:{id:string;nonce:string};
}
const panel='rounded-xl border border-white/[0.09] bg-white/[0.025] backdrop-blur-xl p-5';
const action='bg-transparent border-none p-0 text-xs font-light tracking-wider text-white/70 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60 focus-visible:outline-offset-4';
export function FormaWorkspace({ambiente="business",contextId,startCreation=true,expanded=false,onExpand,onClose,onPrepareCreation,onBrowseHome,onOpenResult,onRequestRevision,onReadRequest,mesaVisible,requestedSource,onQueueEdit,onReadEdit,onRegisterLeave}:Props){
 const [catalog,setCatalog]=useState<FormaCatalog|null>(null),[loadError,setLoadError]=useState(''),[loading,setLoading]=useState(true);
 const [query,setQuery]=useState(''),[selected,setSelected]=useState('abertura'),[refresh,setRefresh]=useState(0);
 const [view,setView]=useState<'home'|'folder'|'project'|'models'|'brief'|'create'>(startCreation?'create':'home');
 const deskGuard=useRef<null|(()=>Promise<boolean>)>(null);
 async function navigate(next:typeof view){if(view==='create'&&deskGuard.current&&!await deskGuard.current())return;setView(next);}
 function registerDesk(g:null|(()=>Promise<boolean>)){deskGuard.current=g;onRegisterLeave?.(g);}
 const [mode,setMode]=useState<FormaMode>('static');
 const [realSource,setRealSource]=useState<StudioSource|undefined>();
 async function openRealSource(p:StudioSource){if(deskGuard.current&&!await deskGuard.current())throw Error('salve o trabalho atual');setRealSource(p);setView('create');}

 useEffect(()=>{window.dispatchEvent(new CustomEvent('pulso:bench-view',{detail:{app:'forma',contextId,tab:view,selection:{mode}}}));},[contextId,view,mode]);
 const [folder,setFolder]=useState<FormaFolder>(FORMA_FOLDERS[0]);
 const [folders,setFolders]=useState<FormaFolder[]>(FORMA_FOLDERS);
 const [newFolder,setNewFolder]=useState(false),[folderName,setFolderName]=useState('');
 useEffect(()=>{try{const saved=JSON.parse(sessionStorage.getItem('pulso:forma-folders:'+contextId)||'[]');if(Array.isArray(saved))queueMicrotask(()=>setFolders([...FORMA_FOLDERS,...saved.filter(f=>f&&typeof f.id==='string'&&typeof f.name==='string'&&['static','web'].includes(f.mode)&&f.demo===true)]));}catch{/* keep the authorized pilot and explicit studies */}},[contextId]);
 function addFolder(event:React.FormEvent){event.preventDefault();if(!folderName.trim())return;const next=[...folders,{id:crypto.randomUUID(),name:folderName.trim().toLocaleLowerCase('pt-BR'),mode,demo:true}];setFolders(next);try{sessionStorage.setItem('pulso:forma-folders:'+contextId,JSON.stringify(next.filter(f=>!FORMA_FOLDERS.some(b=>b.id===f.id))));}catch{setStatus('pasta criada apenas enquanto esta área estiver aberta.');}setFolderName('');setNewFolder(false);}
 async function changeMode(next:FormaMode){if(deskGuard.current&&!await deskGuard.current())return;setRealSource(undefined);setMode(next);setView('create');setQuery('');setNewFolder(false);onBrowseHome();}
 function openPage(pageId:string){if(!project?.pages.some(p=>p.pageId===pageId))return;setSelected(pageId);setView('project');setStatus('');setVersions([]);setHistoryError('');}
 function openStudy(index:number){const scope={workspaceId:'forma-ui-study',projectId:folder.id};onOpenResult({id:'forma-study-'+folder.id+'-'+index,title:folder.name+' · teste '+(index+1),contextId,content:'```pulso-miniapp\n'+JSON.stringify({schemaVersion:1,scope,readOnly:true,notice:'estudo visual de teste · sem projeto no motor e sem envio de alterações.',pages:[{...scope,artifactId:'ui-study',pageId:'teste-'+(index+1),version:'study-v1',kind:'page',url:'',skillRef:'pulso-miniapp-workflows',html:formaStudyHtml(mode,index)}]})+'\n```'});}
 const storageKey='pulso:forma:'+contextId;
 const [journal]=useState(()=>{
  try{return typeof window==='undefined'?{}:JSON.parse(sessionStorage.getItem(storageKey)||'{}');}catch{return {};}
 });
 const [drafts,setDrafts]=useState<Record<string,Draft>>(()=>Object.fromEntries(Object.entries(journal.drafts||{}).filter(([,v])=>v&&typeof (v as Draft).text==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test((v as Draft).id))) as Record<string,Draft>);
 const [receipts,setReceipts]=useState<Receipt[]>(()=>Array.isArray(journal.receipts)?journal.receipts.filter((r:Receipt)=>typeof r.requestId==='string'):[]),[pending,setPending]=useState(false),[status,setStatus]=useState('');
 const [versions,setVersions]=useState<Version[]>([]),[historyError,setHistoryError]=useState(''),[opening,setOpening]=useState(false);
 const consumedSource=useRef('');
 useEffect(()=>{
  if(!requestedSource||consumedSource.current===requestedSource.nonce)return;
  let live=true;
  void(async()=>{
   const source=(await listStudioSources(contextId)).find(item=>item.id===requestedSource.id&&item.app==='forma');
   if(!source)throw Error('entrega não localizada neste contexto');
   if(!live)return;
   if(deskGuard.current&&!await deskGuard.current())throw Error('salve o trabalho atual antes de abrir a entrega');
   if(!live)return;
   consumedSource.current=requestedSource.nonce;setMode(source.mode==='web'?'web':'static');setRealSource(source);setView('create');
  })().catch(error=>{if(live)setStatus(error instanceof Error?error.message:String(error));});
  return()=>{live=false;};
 },[contextId,requestedSource]);


 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus();},[]);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/miniapps/forma',{signal:controller.signal,cache:'no-store'}).then(async r=>{
   if(!r.ok)throw Error('offline');
   const data=parseFormaCatalog(await r.json());
   if(data.contextId!==contextId)throw Error('context');
   setCatalog(data);
  }).catch(e=>{if(e.name!=='AbortError'){setCatalog(null);setLoadError(e.message==='context'?'Este piloto pertence à conversa Business. Abra a FORMA nesse contexto para continuar.':'O motor não respondeu. Nenhuma versão antiga será apresentada como atual.');}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[contextId,refresh]);
 useEffect(()=>{
  try{sessionStorage.setItem(storageKey,JSON.stringify({drafts,receipts}));}catch{queueMicrotask(()=>setStatus('O navegador não guardou o rascunho. Mantenha esta área aberta.'));}
 },[drafts,receipts,storageKey]);
 useEffect(()=>{
  if(!receipts.length)return;
  let cancelled=false;
  async function check(){
   for(const r of receipts){
    if(['success','completed','error','failed'].includes(r.status||''))continue;
    try{const next=await onReadRequest(r.requestId);if(!cancelled&&next&&next!==r.status)setReceipts(previous=>previous.map(p=>p.requestId===r.requestId?{...p,status:next}:p));}catch{/* keep the last observed state; never manufacture completion */}
   }
  }
  void check();const timer=setInterval(check,8000);
  return ()=>{cancelled=true;clearInterval(timer);};
 },[receipts,onReadRequest]);
 const project=catalog?.projects[0];
 const page=project?.pages.find(p=>p.pageId===selected)??project?.pages[0];
 useEffect(()=>{
  if(!page||view!=='project'||folder.demo)return;
  const controller=new AbortController();
  fetch('/api/miniapps/forma/pages/'+page.pageId+'/versions',{signal:controller.signal,cache:'no-store'}).then(async r=>{
   if(!r.ok)throw Error('history');const data=await r.json();
   if(data.scope?.workspaceId!==page.workspaceId||data.scope?.projectId!==page.projectId||data.pageId!==page.pageId||!Array.isArray(data.versions))throw Error('history');
   setVersions(data.versions);
  }).catch(e=>{if(e.name!=='AbortError')setHistoryError('Histórico indisponível. O projeto atual permanece preservado.');});
  return ()=>controller.abort();
 },[page,refresh,view,folder.demo]);
 const key=page?[page.workspaceId,page.projectId,page.artifactId,page.version,page.pageId].join(':'):'';
 const draft=drafts[key];
 const staleDraft=page?Object.entries(drafts).find(([k,d])=>k!==key&&k.startsWith(page.workspaceId+':'+page.projectId+':'+page.artifactId+':')&&k.endsWith(':'+page.pageId)&&d.text.trim()):undefined;
 const dirty=Object.values(drafts).some(d=>d.text?.trim());
 async function submit(event:React.FormEvent){
  event.preventDefault();if(!page||!project||!draft?.text.trim()||pending)return;
  setPending(true);setStatus('');
  try{
   const request=requestRevision(page,project,{id:draft.id,instruction:draft.text,origin:'preview'});
   const receipt=await onRequestRevision(request);
   if(receipt.id!==request.id)throw Error('receipt_mismatch');
   setReceipts(previous=>[{...receipt,pageId:page.pageId},...previous.filter(r=>r.id!==receipt.id)].slice(0,20));
   setDrafts(previous=>({...previous,[key]:{...draft,text:''}}));
   setStatus('Pedido registrado. A resposta chega à conversa de origem.');
  }catch(e){setStatus(e instanceof Error&&e.message==='revision_conflict'?'A versão mudou. Seu texto foi preservado; atualize a fonte e reconcilie o pedido.':'Pedido não confirmado. O texto e o mesmo ID foram preservados para nova tentativa.');}
  finally{setPending(false);}
 }
 async function openHistory(version:Version){
  if(!page||opening)return;setOpening(true);setStatus('');
  try{
   const r=await fetch('/api/miniapps/forma/pages/'+page.pageId+'/versions/'+version.id,{cache:'no-store'});
   if(!r.ok)throw Error('history');const data=await r.json();
   const content='```pulso-miniapp\n'+JSON.stringify(data)+'\n```';
   const document=parseMiniappDocument(content);
   if(!document?.readOnly||document.scope.workspaceId!==page.workspaceId||document.scope.projectId!==page.projectId)throw Error('context');
   onOpenResult({id:'forma-history-'+version.id,title:page.title+' · versão '+version.number+' · consulta',contextId,content});
  }catch{setStatus('Não foi possível abrir a versão histórica. Nenhuma restauração foi aplicada.');}
  finally{setOpening(false);}
 }
 useEffect(()=>{if(view==='create')return;window.dispatchEvent(new CustomEvent('pulso:miniapp-binding',{detail:{app:'forma',contextId,projectId:view==='project'?project?.projectId:undefined,name:view==='project'?project?.title:undefined,revision:view==='project'?project?.version:undefined,pageId:view==='project'?page?.pageId:undefined}}));},[contextId,view,project,mesaVisible,page]);
 if(mode==='web'||realSource?.edit==='opendesign')return <section aria-label="Área FORMA" className="relative h-full w-full flex flex-col text-[#fbf9f5] pulso-surface-glass overflow-hidden lowercase"><MiniappHeader glyph={AGENT_IDENTITIES.designer.glyph} name={AGENT_IDENTITIES.designer.name} description="sites, páginas, apresentações e interfaces" contextLabel={'PULSO · '+ambiente.toUpperCase()+' · '+(mode==='static'?'ESTÁTICO':'WEB')} headingRef={heading} onClose={()=>void (async()=>{if(deskGuard.current&&!await deskGuard.current())return;onClose();})()}>{onExpand&&<MiniappExpand name="FORMA" expanded={expanded} onExpand={onExpand}/>}</MiniappHeader><FormaWebDesk key={realSource?.id||mode} source={realSource} mode={mode} onBack={mode==='static'?()=>{void(async()=>{if(deskGuard.current&&!await deskGuard.current())return;setRealSource(undefined);})();}:undefined} contextId={contextId} tabs={<FormaTabs mode={mode} onChange={changeMode}/>} onQueueEdit={onQueueEdit} onReadEdit={onReadEdit} onRegisterLeave={registerDesk}/></section>;
 return <section aria-label="Área FORMA" className="relative h-full w-full flex flex-col text-[#fbf9f5] pulso-surface-glass overflow-hidden lowercase">
  <MiniappHeader glyph={AGENT_IDENTITIES.designer.glyph} name={AGENT_IDENTITIES.designer.name} description="projetos, peças e experiências" contextLabel={'PULSO · '+ambiente.toUpperCase()} headingRef={heading} onClose={()=>void (async()=>{if(deskGuard.current&&!await deskGuard.current())return;onClose();})()} disabled={pending}>{onExpand&&<MiniappExpand name="FORMA" expanded={expanded} onExpand={onExpand}/>}</MiniappHeader>
  <ProductionBench name="FORMA" navigation={<FormaTabs mode={mode} onChange={changeMode}/>} library={<><StudioSourceLibrary contextId={contextId} app="forma" mode="static" onWork={openRealSource}/>
   <input aria-label="buscar pasta FORMA" value={query} onChange={e=>setQuery(e.target.value)} placeholder="buscar pasta" className="w-full bg-transparent border-b border-white/10 text-xs py-3 outline-none"/>
   <button className="production-control" onClick={()=>{void navigate('create');onBrowseHome();}}><Plus size={13}/>nova peça</button>
   <button className="production-control" onClick={()=>setNewFolder(v=>!v)}><FolderOpen size={13}/>nova pasta</button>
   <button className="production-control" onClick={()=>void navigate('models')}>modelos</button><button className="production-control" onClick={()=>void navigate('brief')}>direção e briefing</button>
   {newFolder&&<form onSubmit={addFolder}><input aria-label="nome da pasta" value={folderName} maxLength={60} onChange={e=>setFolderName(e.target.value)} className="w-full bg-transparent border-b border-white/10 text-xs py-2"/><button className="production-control" disabled={!folderName.trim()}>criar pasta</button><p className="text-[10px] opacity-40">rascunho de organização nesta aba</p></form>}
   {folders.filter(f=>f.mode===mode&&f.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).map(f=><div key={f.id} className="production-folder"><button className="production-control" aria-expanded={folder.id===f.id} onClick={()=>{void (async()=>{if(deskGuard.current&&!await deskGuard.current())return;setFolder(f);setView(f.demo?'folder':'project');})();}}><FolderOpen size={13}/><span>{f.name}</span></button>{folder.id===f.id&&!f.demo&&project&&<><button className="production-control production-project" onClick={()=>setView('project')}><span>{project.title}</span></button>{project.pages.map(p=><button key={p.pageId} className="production-control production-project" aria-pressed={view==='project'&&page?.pageId===p.pageId} onClick={()=>openPage(p.pageId)}><span>{p.title}</span></button>)}</>}</div>)}
  </>} tools={view==='project'&&project&&page?<><p className="text-xs opacity-70">{page.title}</p><p className="text-[10px] opacity-40 my-3">revisão {page.version.slice(0,12)}</p><button className="production-control" disabled={loading||pending} onClick={()=>{setLoading(true);setLoadError('');setRefresh(n=>n+1);}}>atualizar fonte</button><p role="status" className="text-xs opacity-50 py-3">{status}</p>{receipts.map(r=><p key={r.requestId} className="text-[10px] opacity-40">{r.pageId} · {formaQueueStatus(r.status||'')}</p>)}<section aria-label="Histórico da página" className={panel+" space-y-4"}><h3 className="font-mono text-[9px] tracking-[0.2em] text-white/40">HISTÓRICO · {page.title.toLocaleUpperCase('pt-BR')}</h3>{historyError?<p role="alert" className="text-xs text-white/60">{historyError}</p>:!versions.length?<p className="text-xs text-white/45">nenhuma versão registrada</p>:versions.map(v=><div key={v.id} className="flex justify-between gap-4 items-start text-xs font-light"><div><p>Versão {v.number} · {v.label}</p><p className="text-[10px] text-white/40 mt-1">{new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo',hour12:false}).format(v.createdAt)}</p></div><button className={action} disabled={opening} onClick={()=>void openHistory(v)}>[ abrir v{v.number} ↗ ]</button></div>)}</section></>:<p className="text-[10px] opacity-40 mb-3">selecione uma peça para ver seus elementos</p>}>
  <div id="forma-browser-content" className={view==='create'?'h-full min-h-0':'flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5'}>
   {view==='create'&&<FormaDesk source={realSource} key={contextId+':'+mode} contextId={contextId} mode={mode} onQueueEdit={onQueueEdit} onReadEdit={onReadEdit} onRegisterLeave={registerDesk}/>}
   {view==='home'&&<>
    <div className="flex gap-5 items-center justify-between"><input aria-label="buscar pasta" value={query} onChange={e=>setQuery(e.target.value)} placeholder="buscar pasta" className="bg-transparent border-b border-white/10 outline-none text-sm placeholder:text-white/30 flex-1 min-w-0 py-3"/><button className={action} onClick={()=>setNewFolder(true)}>[ nova pasta ]</button></div>
    {newFolder&&<form onSubmit={addFolder} className={panel+' flex flex-wrap gap-4 items-center'}><input autoFocus aria-label="nome da pasta" maxLength={60} value={folderName} onChange={e=>setFolderName(e.target.value)} placeholder="nome da pasta" className="min-w-0 flex-1 bg-transparent border-b border-white/20 outline-none py-2"/><button className={action} disabled={!folderName.trim()}>[ criar ]</button><button type="button" className={action} onClick={()=>setNewFolder(false)}>[ cancelar ]</button><p className="w-full text-[10px] text-white/40">pasta local nesta aba · arquivos originais preservados</p></form>}
    <FormaFolderGrid folders={folders.filter(f=>f.mode===mode&&f.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))} onNew={()=>setNewFolder(true)} onOpen={f=>{setFolder(f);setView('folder');setQuery('');}}/>
   </>}
   {(view==='models'||view==='brief')&&<FormaCreation key={contextId+':'+mode+':'+view} contextId={contextId} mode={mode} library={view==='models'} initialBrand={''} onPrepare={onPrepareCreation} onPreview={(title,poster)=>onOpenResult({id:'forma-model-'+poster.split('/').pop(),title,contextId,content:'![modelo '+title+']('+poster+')\n\nModelo oficial do Open Design. Imagem de referência; selecionar não comprova execução do motor.'})}/>}

   {(view==='folder'||view==='project')&&folder.demo&&FORMA_FOLDERS.some(f=>f.id===folder.id)&&<>
    <div><p className="text-[10px] tracking-widest text-white/35 mb-3">TESTE DE NAVEGAÇÃO · ESTÁTICO</p><h3 className="text-2xl font-light">{folder.name}</h3><p className="text-xs text-white/45 mt-3">exemplos · clique para abrir · sem execução</p></div>
    <div className="grid grid-cols-2 gap-3 sm:gap-5">{[0,1,2].map(i=><button key={i} className="text-left group" onClick={()=>openStudy(i)}><FormaThumbnail title={'estudo '+(i+1)} html={formaStudyHtml(mode,i)}/><span className="flex justify-between mt-3 text-xs text-white/65"><span>{['capa editorial','composição','página de encerramento'][i]}</span><span>↗</span></span></button>)}</div>
   </>}
   {view==='folder'&&folder.demo&&!FORMA_FOLDERS.some(f=>f.id===folder.id)&&<section className={panel}><h3 className="text-xl font-light">{folder.name}</h3><p className="text-sm text-white/45 mt-3">pasta vazia · teste de organização nesta aba</p></section>}
   {view==='folder'&&!folder.demo&&<>
    <div className="flex justify-between gap-4 items-center"><h3 className="text-2xl font-light">{folder.name}</h3><span className="text-[10px] text-white/35">1 projeto conectado</span></div>
    {loading?<p role="status" className="text-xs text-white/50">consultando o motor…</p>:loadError?<p role="alert">{loadError}</p>:project&&<button className="block w-full text-left group" onClick={()=>setView('project')}><FormaThumbnail title={project.title} url={project.pages[0]?.url}/><span className="flex justify-between gap-5 mt-4"><span><span className="block text-lg font-light">{project.title}</span><span className="block text-xs text-white/45 mt-2">{project.subtitle}</span></span><span className="text-xs text-white/45">{project.pages.length} peças ↗</span></span></button>}
   </>}
   {view==='project'&&!folder.demo&&(loading?<p role="status">consultando o motor…</p>:loadError?<p role="alert">{loadError}</p>:project&&page?<MiniappReview key={page.pageId+':'+page.version} sharedComposer scope={{workspaceId:page.workspaceId,projectId:page.projectId}} pages={[page]} initialPageId={page.pageId} onRequestRevision={onRequestRevision}/>:<p>nenhum trabalho disponível nesta fonte</p>)}

   {dirty&&<p className="text-[10px] text-white/40">Rascunhos preservados nesta aba, por página e revisão.</p>}
  </div>
 </ProductionBench></section>;
}
