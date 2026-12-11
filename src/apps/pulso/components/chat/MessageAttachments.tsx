'use client';

import React from 'react';
import {createPortal} from 'react-dom';
import {PdfPreview} from './PdfPreview';
import {ImagePreview} from './ImagePreview';
import {AttachmentSave,prepareOriginal,savePrepared,type PreparedOriginal} from './AttachmentSave';
import {CheckSquare,ChevronLeft,ChevronRight,Download,FileText,Paperclip,Square,X} from 'lucide-react';
import {getDownloadURL,ref} from 'firebase/storage';
import {storage} from '../../../../shared/lib/firebase/client';

export interface RenderableAttachment {
  id:string;
  name:string;
  type?:string;
  mimeType?:string;
  url?:string;
  storagePath?:string;
  sizeBytes?:number;
}

interface MessageAttachmentsProps {
  attachments?:RenderableAttachment[];
  align?:'start'|'end';
  onPreviewImage?:(attachment:RenderableAttachment)=>void;
  onPreviewPdf?:(attachment:RenderableAttachment)=>void;
}

type ResolvedAttachment=RenderableAttachment&{resolvedUrl?:string;failed?:boolean};

const formatSize=(bytes?:number)=>!bytes?'':bytes<1024*1024?`${(bytes/1024).toFixed(1)}kb`:`${(bytes/(1024*1024)).toFixed(1)}mb`;
const attachmentKind=(attachment:RenderableAttachment)=>{
  const mime=String(attachment.mimeType||'').toLowerCase();
  const kind=String(attachment.type||'').toLowerCase();
  if(kind==='image'||mime.startsWith('image/'))return'image';
  if(kind==='audio'||mime.startsWith('audio/'))return'audio';
  if(kind==='video'||mime.startsWith('video/'))return'video';
  if(kind==='pdf'||mime==='application/pdf'||attachment.name.toLowerCase().endsWith('.pdf'))return'pdf';
  return'generic';
};

export function MessageAttachments({attachments,align='start',onPreviewImage,onPreviewPdf}:MessageAttachmentsProps){
  const ordered=React.useMemo(()=>attachments||[],[attachments]);
  const groupKey=React.useMemo(()=>`pulso:attachment-group:${ordered.map(item=>item.id).join('|')}`,[ordered]);
  const [resolved,setResolved]=React.useState<Record<string,ResolvedAttachment>>({});
  const [selected,setSelected]=React.useState<Set<string>>(new Set());
  const [current,setCurrent]=React.useState<number|null>(null);
  const [prepared,setPrepared]=React.useState<PreparedOriginal>();
  const [preparing,setPreparing]=React.useState(false);
  const [status,setStatus]=React.useState('');

  React.useEffect(()=>{
    let cancelled=false;
    try{
      const saved=JSON.parse(localStorage.getItem(groupKey)||'{}') as {selected?:string[];current?:number};
      queueMicrotask(()=>{
        if(cancelled)return;
        setSelected(new Set((saved.selected||[]).filter(id=>ordered.some(item=>item.id===id))));
        // Remember position only; never reopen a modal merely by loading history.
      });
    }catch{}
    return()=>{cancelled=true;};
  },[groupKey,ordered]);

  React.useEffect(()=>{
    try{localStorage.setItem(groupKey,JSON.stringify({selected:[...selected],current}));}catch{}
  },[current,groupKey,selected]);

  const updateResolved=React.useCallback((item:ResolvedAttachment)=>setResolved(previous=>({...previous,[item.id]:item})),[]);
  const toggle=React.useCallback((id:string)=>setSelected(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next;}),[]);
  const active=current===null?null:resolved[ordered[current]?.id]||ordered[current];

  React.useEffect(()=>()=>{if(prepared)URL.revokeObjectURL(prepared.url);},[prepared]);
  React.useEffect(()=>{setPrepared(undefined);setStatus('');},[selected,groupKey]);
  const download=async(items:RenderableAttachment[])=>{
    if(preparing)return;
    if(prepared){savePrepared(prepared,setStatus,Boolean(navigator.canShare?.({files:[prepared.file]})));return;}
    if(items.length===1){setCurrent(ordered.findIndex(item=>item.id===items[0].id));return;}
    setPreparing(true);setStatus('preparando conjunto…');
    const originals:PreparedOriginal[]=[];
    try{
      for(const item of items){const resolvedItem=resolved[item.id];originals.push(await prepareOriginal({...item,url:resolvedItem?.resolvedUrl||item.url}));}
      const {zipSync}=await import('fflate');
      const files:Record<string,Uint8Array>={};
      for(const [index,item] of originals.entries())files[`${index+1}-${item.file.name.replace(/[\\/]/g,'_')}`]=new Uint8Array(await item.file.arrayBuffer());
      const file=new File([zipSync(files,{level:0}) as Uint8Array<ArrayBuffer>],'anexos.zip',{type:'application/zip'});
      setPrepared({file,url:URL.createObjectURL(file)});setStatus('conjunto pronto para salvar');
    }catch(error){setStatus(error instanceof Error?error.message:'falha ao preparar conjunto');}
    finally{for(const item of originals)URL.revokeObjectURL(item.url);setPreparing(false);}
  };

  React.useEffect(()=>{
    if(current===null)return;
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape')setCurrent(null);
      if(event.key==='ArrowLeft')setCurrent(value=>value===null?null:(value-1+ordered.length)%ordered.length);
      if(event.key==='ArrowRight')setCurrent(value=>value===null?null:(value+1)%ordered.length);
    };
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  },[current,ordered.length]);

  if(!ordered.length)return null;
  const totalBytes=ordered.reduce((total,item)=>total+(item.sizeBytes||0),0);
  const chosen=ordered.filter(item=>selected.has(item.id));

  return <div className={`mt-2 flex w-full max-w-xl flex-col gap-2 ${align==='end'?'items-end':'items-start'}`} data-attachment-group={groupKey}>
    {ordered.length>1&&<div className="flex w-full items-center justify-between border-b border-white/10 pb-2 text-[9px] uppercase tracking-widest text-[#fbf9f5]/50"><span>{ordered.length} arquivos{totalBytes?` · ${formatSize(totalBytes)}`:''}</span><span>{selected.size?`${selected.size} selecionados`:'conjunto ordenado'}</span></div>}
    <div className={`grid w-full grid-cols-1 gap-2 ${ordered.length>1?'sm:grid-cols-2':''}`}>{ordered.map((attachment,index)=><AttachmentItem key={attachment.id} attachment={attachment} groupCount={ordered.length} selected={selected.has(attachment.id)} onToggle={()=>toggle(attachment.id)} onOpen={()=>setCurrent(index)} onResolved={updateResolved} onPreviewImage={onPreviewImage} onPreviewPdf={onPreviewPdf} />)}</div>
    <div className="flex flex-wrap items-center gap-3 text-[9px] uppercase tracking-widest text-[#fbf9f5]/55">
      {ordered.length>1&&<button type="button" onClick={()=>setSelected(selected.size===ordered.length?new Set():new Set(ordered.map(item=>item.id)))} className="hover:text-white">{selected.size===ordered.length?'limpar seleção':'selecionar todos'}</button>}
      <button type="button" disabled={preparing} onClick={()=>void download(chosen.length?chosen:ordered)} className="inline-flex items-center gap-1 hover:text-white"><Download size={12}/>{prepared?'salvar conjunto':preparing?'preparando…':chosen.length?`baixar ${chosen.length} selecionados`:ordered.length===1?'baixar original':'baixar todos'}</button>
      {status&&<span role="status" className="normal-case tracking-normal text-[#fbf9f5]/45">{status}</span>}
    </div>
    {current!==null&&active&&<AttachmentViewer
      attachment={active}
      index={current}
      count={ordered.length}
      onClose={()=>setCurrent(null)}
      onPrevious={()=>setCurrent((current-1+ordered.length)%ordered.length)}
      onNext={()=>setCurrent((current+1)%ordered.length)}

    />}
  </div>;
}

function AttachmentItem({attachment,groupCount,selected,onToggle,onOpen,onResolved,onPreviewImage,onPreviewPdf}:{attachment:RenderableAttachment;groupCount:number;selected:boolean;onToggle:()=>void;onOpen:()=>void;onResolved:(attachment:ResolvedAttachment)=>void;onPreviewImage?:MessageAttachmentsProps['onPreviewImage'];onPreviewPdf?:MessageAttachmentsProps['onPreviewPdf']}){
  const [storageUrl,setStorageUrl]=React.useState('');
  const [resolutionFailed,setResolutionFailed]=React.useState(false);
  const url=attachment.url||storageUrl;
  const failed=resolutionFailed||(!url&&!attachment.storagePath);
  React.useEffect(()=>{
    if(attachment.url){onResolved({...attachment,resolvedUrl:attachment.url});return;}
    if(!attachment.storagePath){onResolved({...attachment,failed:true});return;}
    let cancelled=false;
    void getDownloadURL(ref(storage,attachment.storagePath)).then(value=>{if(!cancelled){setStorageUrl(value);onResolved({...attachment,resolvedUrl:value});}}).catch(()=>{if(!cancelled){setResolutionFailed(true);onResolved({...attachment,failed:true});}});
    return()=>{cancelled=true;};
  },[attachment,onResolved]);
  const kind=attachmentKind(attachment);
  const open=()=>{
    if(kind==='pdf'&&onPreviewPdf&&url){onPreviewPdf({...attachment,url});return;}
    onOpen();
  };
  return <article className="relative min-w-0 border-b border-white/10 pb-2" data-attachment-id={attachment.id}>
    {groupCount>1&&<button type="button" aria-label={selected?`remover ${attachment.name} da seleção`:`selecionar ${attachment.name}`} aria-pressed={selected} onClick={onToggle} className="absolute right-0 top-0 z-10 p-1 text-white/50 hover:text-white">{selected?<CheckSquare size={14}/>:<Square size={14}/>}</button>}
    <button type="button" onClick={open} disabled={!url||failed} className={`flex w-full min-w-0 gap-2 bg-transparent py-1 text-left disabled:opacity-40 ${kind==='image'?'flex-col items-start':'items-center pr-7'}`} title={`Visualizar ${attachment.name}`}>
      {kind==='image'&&url?<img src={url} alt={attachment.name} width={320} height={240} loading="lazy" className="h-auto max-h-64 max-w-full object-contain"/>:kind==='pdf'?<FileText size={20} className="shrink-0 text-[#b8283e]"/>:<Paperclip size={18} className="shrink-0 text-white/40"/>}
      <span className="min-w-0"><span className="block truncate text-[10px] text-[#fbf9f5]/70">{attachment.name}</span><span className="block text-[9px] uppercase tracking-widest text-[#fbf9f5]/35">{failed?'indisponível':url?`${kind}${formatSize(attachment.sizeBytes)?` · ${formatSize(attachment.sizeBytes)}`:''}`:'carregando'}</span></span>
    </button>
  </article>;
}

export function AttachmentViewer({attachment,index,count,onClose,onPrevious,onNext}:{attachment:ResolvedAttachment;index:number;count:number;onClose:()=>void;onPrevious:()=>void;onNext:()=>void}){
  const kind=attachmentKind(attachment);
  const url=attachment.resolvedUrl||attachment.url||'';
  const [original,setOriginal]=React.useState<PreparedOriginal>();
  const [status,setStatus]=React.useState('');
  const root=React.useRef<HTMLDivElement>(null);
  const touchStart=React.useRef<{x:number;y:number}|null>(null);
  React.useEffect(()=>{
    const controller=new AbortController();let prepared:PreparedOriginal|undefined;
    setOriginal(undefined);setStatus('');
    void prepareOriginal({...attachment,url},controller.signal).then(value=>{prepared=value;if(controller.signal.aborted)URL.revokeObjectURL(value.url);else setOriginal(value);}).catch(error=>{if(!controller.signal.aborted)setStatus(error.message||'original indisponível');});
    return()=>{controller.abort();if(prepared)URL.revokeObjectURL(prepared.url);};
  },[attachment.id,url]);
  React.useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    root.current?.focus({preventScroll:true});
    const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
  },[]);
  if(typeof document==='undefined')return null;
  return createPortal(<div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Visualizando ${attachment.name}`} data-attachment-viewer className="fixed inset-0 z-[180] flex min-h-0 flex-col text-[#fbf9f5] outline-none" style={{background:'rgb(var(--pulso-surface-rgb, 21 21 21) / .82)',color:'rgb(var(--pulso-ink-rgb, 251 249 245))',backdropFilter:'blur(20px)',WebkitBackdropFilter:'blur(20px)',padding:'max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))'}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}if(event.key==='Tab'){const buttons=Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled),audio,video')||[]);const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===root.current)){event.preventDefault();last?.focus();}else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===root.current)){event.preventDefault();first?.focus();}}}}>
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-current/10 pb-1"><span className="min-w-0 truncate text-xs" title={attachment.name}>{attachment.name}</span>{count>1&&<span className="shrink-0 text-[10px]">{index+1} de {count}</span>}<button type="button" onClick={onClose} aria-label="Fechar visualizador" className="flex min-h-11 min-w-11 items-center justify-center"><X size={18}/></button></header>
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto py-2">
      {kind==='image'&&<ImagePreview key={attachment.id} url={original?.url||url} name={attachment.name}/>}
      {kind==='pdf'&&(original?<PdfPreview key={attachment.id} file={original.file} name={attachment.name}/>:<p role="status" className="text-sm">{status||'carregando pdf…'}</p>)}
      {kind==='audio'&&<audio controls src={original?.url||url} className="w-full max-w-xl"/>}
      {kind==='video'&&<video controls src={original?.url||url} className="max-h-full max-w-full"/>}
      {kind==='generic'&&<div className="text-center text-sm"><Paperclip className="mx-auto mb-3"/><p>prévia não disponível</p><p className="mt-1 text-xs opacity-60">salve o original para abrir em outro app</p></div>}
    </div>
    {count>1&&<nav aria-label="navegar arquivos" className="flex shrink-0 items-center justify-center gap-4" onTouchStart={event=>{if(event.touches.length===1)touchStart.current={x:event.touches[0].clientX,y:event.touches[0].clientY};}} onTouchEnd={event=>{const start=touchStart.current;touchStart.current=null;if(!start)return;const end=event.changedTouches[0];if(Math.abs(end.clientX-start.x)>60&&Math.abs(end.clientY-start.y)<40)(end.clientX<start.x?onNext:onPrevious)();}}><button type="button" onClick={onPrevious} aria-label="Arquivo anterior" className="min-h-11 min-w-11"><ChevronLeft/></button><span className="text-xs">{index+1} de {count}</span><button type="button" onClick={onNext} aria-label="Próximo arquivo" className="min-h-11 min-w-11"><ChevronRight/></button></nav>}
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-1 text-[10px]"><span>{formatSize(attachment.sizeBytes)||attachment.mimeType||'arquivo original'}</span><AttachmentSave original={original} status={kind==='pdf'&&!original?'':status} onStatus={setStatus}/></footer>
  </div>,document.body);
}
