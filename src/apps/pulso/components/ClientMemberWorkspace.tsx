'use client';
import React,{useCallback,useEffect,useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type {ClientProfile} from '../lib/clientProfiles';
import type {VerboBook,VerboProject} from '../lib/verbo';
import {clientAccessRequest,verifiedActorLabel,type VerifiedActor} from '../services/clientAccessApi';
import {authService} from '@/shared/services/authService';
import {AMBIENTES,AMBIENTE_LABELS} from '../lib/ambientes';

type MemberProfile=ClientProfile;
type SharedDocument={id:string;documentId:string;title?:string;folderName?:string;revision?:number;sharedRevision?:number;status:string;parts?:{id:string;title:string;text:string}[]};
type SharedResult={items:SharedDocument[]};
type OwnResult={book:VerboBook};
type Edit={documentId:string;folderId:string;folderName:string;title:string;text:string;expectedRevision:number|null};
const field='w-full bg-transparent outline-none focus-visible:ring-1 focus-visible:ring-current/30 rounded-sm';
export default function ClientMemberWorkspace({profile,actor,onRefresh}:{profile:MemberProfile;actor?:VerifiedActor;onRefresh:()=>Promise<void>}){
  const contextId=`client_${profile.id}_team`,editor=profile.accessRole==='editor';
  const [shared,setShared]=useState<SharedDocument[]>([]),[book,setBook]=useState<VerboBook|null>(null),[selected,setSelected]=useState<string>(''),[view,setView]=useState<'documents'|'business'>('documents');
  const [edit,setEdit]=useState<Edit|null>(null),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[loaded,setLoaded]=useState(false);
  const load=useCallback(async()=>{
    const [sharedResult,own]=await Promise.all([clientAccessRequest<SharedResult>('/api/pulso/verbo-documents',{action:'readShared',contextId}),clientAccessRequest<OwnResult>('/api/pulso/verbo-documents',{action:'read',contextId})]);
    setShared(sharedResult.items);setBook(own.book);setLoaded(true);
    const requested=new URLSearchParams(location.search).get('client-document');
    setSelected(current=>current||requested||sharedResult.items[0]?.documentId||own.book.projects[0]?.id||'');
  },[contextId]);
  useEffect(()=>{void load().catch(error=>setNotice(error.message));},[load]);
  const sharedDocument=shared.find(item=>item.documentId===selected),ownDocument=book?.projects.find(item=>item.id===selected);
  const name=verifiedActorLabel(actor)||authService.getCurrentUser()?.email||'conta verificada';
  function select(id:string){if(dirty){setNotice('salve o rascunho antes de trocar de documento');return;}setEdit(null);setNotice('');setSelected(id);setView('documents');const url=new URL(location.href);url.searchParams.set('client-document',id);history.replaceState(null,'',url);}
  function create(){if(dirty){setNotice('salve o rascunho atual antes de criar outro');return;}const documentId=crypto.randomUUID();setSelected(documentId);setEdit({documentId,folderId:'equipe',folderName:'equipe',title:'',text:'',expectedRevision:null});setDirty(false);setNotice('');setView('documents');}
  function editOwn(document:VerboProject){if(document.parts.length!==1){setNotice('este documento tem várias seções e permanece em leitura neste piloto');return;}setEdit({documentId:document.id,folderId:document.folderId,folderName:book?.folders.find(folder=>folder.id===document.folderId)?.name||'equipe',title:document.title,text:document.parts[0]?.text||'',expectedRevision:document.revision});setDirty(false);}
  async function save(){
    if(!edit||!book||busy)return;setBusy(true);setNotice('');
    try{await clientAccessRequest('/api/pulso/verbo-documents',{action:'saveDocument',contextId,requestId:crypto.randomUUID(),...edit,expectedStamp:book.stamp,brief:'',source:'member-editor'});setDirty(false);setEdit(null);await load();setNotice('rascunho salvo · não aprovado nem enviado');}
    catch(error){setNotice((error as Error).message);}
    finally{setBusy(false);}
  }
  function abandon(){setEdit(null);setDirty(false);setNotice('');}
  const options=[...shared.map(item=>({id:item.documentId,title:item.title||'documento indisponível'})),...(book?.projects||[]).map(item=>({id:item.id,title:item.title}))];
  return <main className="theme-her min-h-screen h-dvh flex flex-col overflow-hidden" data-client-member-workspace={profile.id}>
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-8">
      <div><h1 className="text-sm tracking-[.18em]">{profile.name.toLocaleUpperCase('pt-BR')}</h1><p className="text-[10px] opacity-60 mt-1 break-all" data-verified-speaker>{name}</p></div>
      <button className="min-h-11 text-xs opacity-60" onClick={()=>void authService.logout().then(()=>location.reload())}>sair</button>
      <nav aria-label="ambientes" className="flex w-full items-start justify-center gap-5 md:gap-8 py-1">{AMBIENTES.map(id=>{const available=profile.ambienteIds.includes(id);return <button key={id} disabled={!available} aria-pressed={available&&(id==='business'?view==='business':id==='studio'&&view==='documents')} aria-label={AMBIENTE_LABELS[id]+(available?'':' · não habilitado')} onClick={()=>{if(available)setView(id==='business'?'business':'documents');}} className={'min-h-11 flex flex-col items-center justify-start gap-1 tracking-wider '+(available?'text-[10px]':'text-[9px] opacity-25 cursor-default')}><span>{AMBIENTE_LABELS[id].toUpperCase()}</span>{!available&&<span className="text-[8px] tracking-normal whitespace-nowrap">não habilitado</span>}</button>;})}</nav>
    </header>
    <div className="flex-1 min-h-0 md:grid md:grid-cols-[13rem_minmax(0,1fr)_12rem]">
      <aside className="px-5 md:px-6 md:py-5 md:overflow-y-auto" aria-label="biblioteca do negócio">
        <label className="block text-[10px] tracking-widest opacity-60 mb-2 md:hidden">DOCUMENTOS<select className="w-full min-h-11 bg-transparent text-sm" value={selected} onChange={event=>select(event.target.value)}><option value="">selecionar documento</option>{options.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <div className="hidden md:block"><h2 className="text-[10px] tracking-widest opacity-60 mb-5">BIBLIOTECA</h2><nav className="flex flex-col gap-1">{options.map(item=><button key={item.id} aria-current={selected===item.id?'page':undefined} onClick={()=>select(item.id)} className={'text-left text-xs leading-5 min-h-11 py-2 break-words '+(selected===item.id?'opacity-100':'opacity-60')}>{item.title}</button>)}</nav></div>
        {editor&&<button className="min-h-11 text-xs my-2" onClick={create}>[ novo documento ]</button>}
      </aside>
      <section className="h-full min-h-0 overflow-y-auto px-5 pb-24 md:px-10 md:py-5" aria-label="mesa do negócio">
        {notice&&<p role="status" className="text-xs leading-5 mb-5">{notice}</p>}
        {view==='business'?<article className="max-w-3xl"><h2 className="text-xl font-light mb-6">{profile.businessName}</h2>{Object.entries(profile.setup).filter(([,value])=>value.trim()).map(([key,value])=><section key={key} className="mb-7"><h3 className="text-[10px] tracking-widest opacity-60 mb-2">{({business:'NEGÓCIO',voice:'LINGUAGEM',people:'EQUIPE',objective:'OBJETIVO',sourceNotes:'REFERÊNCIAS'} as Record<string,string>)[key]}</h3><p className="text-sm whitespace-pre-wrap leading-7">{value}</p></section>)}</article>:
        edit?<form className="max-w-3xl flex flex-col gap-5 h-full" onSubmit={event=>{event.preventDefault();void save();}}><input className={field+' text-xl font-light py-3'} aria-label="título do documento" value={edit.title} maxLength={240} required onChange={event=>{setEdit({...edit,title:event.target.value});setDirty(true);}}/><textarea className={field+' text-sm leading-7 flex-1 min-h-64 resize-y'} aria-label="conteúdo do documento" value={edit.text} maxLength={120000} onChange={event=>{setEdit({...edit,text:event.target.value});setDirty(true);}}/><div className="flex gap-6 text-xs pb-5"><button className="min-h-11" type="submit" disabled={busy||!edit.title.trim()}>{busy?'salvando…':'salvar rascunho'}</button><button className="min-h-11 opacity-60" type="button" disabled={busy} onClick={abandon}>descartar edição</button></div></form>:
        sharedDocument?<article className="max-w-3xl"><p className="text-[10px] tracking-widest opacity-50 mb-4">{sharedDocument.status==='stale'?'REVISÃO PENDENTE DE COMPARTILHAMENTO':'DOCUMENTO COMPARTILHADO · LEITURA'}</p><h2 className="text-xl font-light mb-7">{sharedDocument.title||'documento atualizado'}</h2>{sharedDocument.parts?.map(part=><section key={part.id} className="prose prose-sm max-w-none text-current leading-7 mb-8"><ReactMarkdown remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown></section>)}{sharedDocument.status==='stale'&&<p className="text-sm opacity-60">Uma nova revisão aguarda compartilhamento. O conteúdo anterior não foi substituído silenciosamente.</p>}</article>:
        ownDocument?<article className="max-w-3xl"><h2 className="text-xl font-light mb-7">{ownDocument.title}</h2>{editor&&<button className="text-xs min-h-11 mb-5" onClick={()=>editOwn(ownDocument)}>editar rascunho</button>}{ownDocument.parts.map(part=><section key={part.id} className="prose prose-sm max-w-none text-current leading-7 mb-8"><ReactMarkdown remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown></section>)}</article>:
        <p role="status" className="text-sm opacity-60 py-10">{loaded?'nenhum documento selecionado':'carregando documentos…'}</p>}
      </section>
      <aside className="hidden md:block px-5 py-5 text-xs" aria-label="propriedades do acesso"><h2 className="text-[10px] tracking-widest opacity-60 mb-5">ACESSO</h2><p>{editor?'edição de conteúdo':'leitura'}</p><p className="mt-3 opacity-60 leading-5">somente {profile.businessName}</p><p className="mt-5 opacity-60 leading-5">A conversa com agentes ainda não está liberada neste piloto.</p><p className="mt-5 opacity-60 leading-5">Alterações da PULSO são exclusivas do perfil [fe].</p><button className="min-h-11 mt-5 opacity-60" onClick={()=>void onRefresh().then(load).catch(error=>setNotice(error.message))}>atualizar acesso</button>{(sharedDocument?.revision!==undefined||ownDocument)&&<p className="opacity-50 mt-5">revisão {sharedDocument?.revision??ownDocument?.revision}</p>}</aside>
    </div>
  </main>;
}
