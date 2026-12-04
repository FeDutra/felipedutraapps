'use client';

import React from 'react';
import {CheckSquare,ChevronLeft,ChevronRight,Download,FileText,Paperclip,Square,X} from 'lucide-react';
import {getDownloadURL,ref} from 'firebase/storage';
import {storage} from '../../../../shared/lib/firebase/client';
import {downloadRequestStatus,shouldOpenAttachmentGroup} from '../../lib/conversationAttachments';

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

const downloadOriginal=async(attachment:ResolvedAttachment,name=attachment.name)=>{
  if(!attachment.resolvedUrl)throw new Error('attachment_unavailable');
  const response=await fetch(attachment.resolvedUrl,{credentials:'omit'});
  if(!response.ok)throw new Error(`attachment_download_${response.status}`);
  const blob=await response.blob();
  const href=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=href;
  anchor.download=name;
  anchor.rel='noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(href),1000);
  return blob.size;
};

export function MessageAttachments({attachments,align='start',onPreviewImage,onPreviewPdf}:MessageAttachmentsProps){
  const ordered=React.useMemo(()=>attachments||[],[attachments]);
  const groupKey=React.useMemo(()=>`pulso:attachment-group:${ordered.map(item=>item.id).join('|')}`,[ordered]);
  const [resolved,setResolved]=React.useState<Record<string,ResolvedAttachment>>({});
  const [selected,setSelected]=React.useState<Set<string>>(new Set());
  const [current,setCurrent]=React.useState<number|null>(null);
  const [status,setStatus]=React.useState('');

  React.useEffect(()=>{
    let cancelled=false;
    try{
      const saved=JSON.parse(localStorage.getItem(groupKey)||'{}') as {selected?:string[];current?:number};
      queueMicrotask(()=>{
        if(cancelled)return;
        setSelected(new Set((saved.selected||[]).filter(id=>ordered.some(item=>item.id===id))));
        if(Number.isInteger(saved.current)&&ordered[saved.current!])setCurrent(saved.current!);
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

  const download=React.useCallback(async(items:RenderableAttachment[])=>{
    const expected=items.length;
    const ready=items.map(item=>resolved[item.id]||item).filter(item=>item.resolvedUrl&&!item.failed);
    if(!ready.length){setStatus('nenhum original disponível para baixar');return;}
    setStatus(`preparando ${ready.length} ${ready.length===1?'arquivo':'arquivos'}${ready.length>1?' · downloads separados':''}`);
    let emitted=0;
    const failures:string[]=[];
    for(const item of ready){
      try{await downloadOriginal(item);emitted+=1;}catch{failures.push(item.name);}
    }
    const unavailable=items.filter(item=>!ready.some(candidate=>candidate.id===item.id)).map(item=>item.name);
    const failed=[...unavailable,...failures];
    setStatus(downloadRequestStatus(expected,emitted,failed));
  },[resolved]);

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
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">{ordered.map((attachment,index)=><AttachmentItem key={attachment.id} attachment={attachment} groupCount={ordered.length} selected={selected.has(attachment.id)} onToggle={()=>toggle(attachment.id)} onOpen={()=>setCurrent(index)} onResolved={updateResolved} onPreviewImage={onPreviewImage} onPreviewPdf={onPreviewPdf}/>)}</div>
    <div className="flex flex-wrap items-center gap-3 text-[9px] uppercase tracking-widest text-[#fbf9f5]/55">
      {ordered.length>1&&<button type="button" onClick={()=>setSelected(selected.size===ordered.length?new Set():new Set(ordered.map(item=>item.id)))} className="hover:text-white">{selected.size===ordered.length?'limpar seleção':'selecionar todos'}</button>}
      <button type="button" onClick={()=>void download(chosen.length?chosen:ordered)} className="inline-flex items-center gap-1 hover:text-white"><Download size={12}/>{chosen.length?`baixar ${chosen.length} selecionados`:ordered.length===1?'baixar original':'baixar todos'}</button>
      {status&&<span role="status" className="normal-case tracking-normal text-[#fbf9f5]/45">{status}</span>}
    </div>
    {current!==null&&active&&<AttachmentViewer
      attachment={active}
      index={current}
      count={ordered.length}
      onClose={()=>setCurrent(null)}
      onPrevious={()=>setCurrent((current-1+ordered.length)%ordered.length)}
      onNext={()=>setCurrent((current+1)%ordered.length)}
      onDownload={()=>void download([ordered[current]])}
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
    if(shouldOpenAttachmentGroup(groupCount)){onOpen();return;}
    const hydrated={...attachment,url};
    if(kind==='image'&&onPreviewImage){onPreviewImage(hydrated);return;}
    if(kind==='pdf'&&onPreviewPdf){onPreviewPdf(hydrated);return;}
    onOpen();
  };
  return <article className="relative min-w-0 border-b border-white/10 pb-2" data-attachment-id={attachment.id}>
    <button type="button" aria-label={selected?`remover ${attachment.name} da seleção`:`selecionar ${attachment.name}`} aria-pressed={selected} onClick={onToggle} className="absolute right-0 top-0 z-10 p-1 text-white/50 hover:text-white">{selected?<CheckSquare size={14}/>:<Square size={14}/>}</button>
    <button type="button" onClick={open} disabled={!url||failed} className="flex w-full min-w-0 items-center gap-2 bg-transparent py-1 pr-7 text-left disabled:opacity-40" title={`Visualizar ${attachment.name}`}>
      {kind==='image'&&url?<img src={url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover"/>:kind==='pdf'?<FileText size={20} className="shrink-0 text-[#b8283e]"/>:<Paperclip size={18} className="shrink-0 text-white/40"/>}
      <span className="min-w-0"><span className="block truncate text-[10px] text-[#fbf9f5]/70">{attachment.name}</span><span className="block text-[9px] uppercase tracking-widest text-[#fbf9f5]/35">{failed?'indisponível':url?`${kind}${formatSize(attachment.sizeBytes)?` · ${formatSize(attachment.sizeBytes)}`:''}`:'carregando'}</span></span>
    </button>
  </article>;
}

function AttachmentViewer({attachment,index,count,onClose,onPrevious,onNext,onDownload}:{attachment:ResolvedAttachment;index:number;count:number;onClose:()=>void;onPrevious:()=>void;onNext:()=>void;onDownload:()=>void}){
  const kind=attachmentKind(attachment);
  const url=attachment.resolvedUrl||attachment.url||'';
  const touchStart=React.useRef<number|null>(null);
  return <div role="dialog" aria-modal="true" aria-label={`Visualizando ${attachment.name}`} className="fixed inset-0 z-[120] flex flex-col bg-black/85 p-3 backdrop-blur-md" onTouchStart={event=>{touchStart.current=event.touches[0]?.clientX??null;}} onTouchEnd={event=>{if(touchStart.current===null)return;const delta=(event.changedTouches[0]?.clientX??touchStart.current)-touchStart.current;if(Math.abs(delta)>60)(delta<0?onNext:onPrevious)();touchStart.current=null;}}>
    <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 text-[#fbf9f5]/70"><span className="min-w-0 truncate text-xs">{attachment.name}</span><span className="shrink-0 text-[10px] uppercase tracking-widest">{index+1} de {count}</span><button type="button" onClick={onClose} aria-label="Fechar visualizador"><X size={18}/></button></header>
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto py-4">
      {kind==='image'&&<img src={url} alt={attachment.name} className="max-h-full max-w-full object-contain"/>}
      {kind==='pdf'&&<iframe src={url} title={attachment.name} className="h-full min-h-[60vh] w-full bg-white"/>}
      {kind==='audio'&&<audio controls autoPlay src={url} className="w-full max-w-xl"/>}
      {kind==='video'&&<video controls autoPlay src={url} className="max-h-full max-w-full"/>}
      {kind==='generic'&&<div className="text-center text-sm text-[#fbf9f5]/60"><Paperclip className="mx-auto mb-3"/><p>Prévia não disponível.</p><p className="mt-1 text-xs opacity-60">O original permanece disponível para download.</p></div>}
      {count>1&&<><button type="button" onClick={onPrevious} aria-label="Arquivo anterior" className="absolute left-0 rounded-full bg-black/30 p-2 text-white/70 hover:text-white"><ChevronLeft/></button><button type="button" onClick={onNext} aria-label="Próximo arquivo" className="absolute right-0 rounded-full bg-black/30 p-2 text-white/70 hover:text-white"><ChevronRight/></button></>}
    </div>
    <footer className="flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-[#fbf9f5]/55"><span>{formatSize(attachment.sizeBytes)||attachment.mimeType||'arquivo original'}</span><button type="button" onClick={onDownload} className="inline-flex items-center gap-2 uppercase tracking-widest hover:text-white"><Download size={14}/>baixar original</button></footer>
  </div>;
}
