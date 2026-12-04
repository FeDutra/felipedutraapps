'use client';

import React from 'react';
import {FileText,Paperclip} from 'lucide-react';
import {getDownloadURL,ref} from 'firebase/storage';
import {storage} from '../../../../shared/lib/firebase/client';

export interface RenderableAttachment {id:string;name:string;type?:string;mimeType?:string;url?:string;storagePath?:string;sizeBytes?:number;}
interface MessageAttachmentsProps {attachments?:RenderableAttachment[];align?:'start'|'end';onPreviewImage?:(attachment:RenderableAttachment)=>void;onPreviewPdf?:(attachment:RenderableAttachment)=>void;}

const formatSize=(bytes?:number)=>!bytes?'':bytes<1024*1024?`${(bytes/1024).toFixed(1)}kb`:`${(bytes/(1024*1024)).toFixed(1)}mb`;

export function MessageAttachments({attachments,align='start',onPreviewImage,onPreviewPdf}:MessageAttachmentsProps){
 if(!attachments?.length)return null;
 return <div className={`mt-2 flex flex-wrap gap-2 ${align==='end'?'justify-end':'justify-start'}`}>
  {attachments.map(attachment=><AttachmentItem key={attachment.id} attachment={attachment} onPreviewImage={onPreviewImage} onPreviewPdf={onPreviewPdf}/>)}
 </div>;
}

function AttachmentItem({attachment,onPreviewImage,onPreviewPdf}:{attachment:RenderableAttachment;onPreviewImage?:MessageAttachmentsProps['onPreviewImage'];onPreviewPdf?:MessageAttachmentsProps['onPreviewPdf']}){
 const [url,setUrl]=React.useState(attachment.url||'');
 const [failed,setFailed]=React.useState(false);
 React.useEffect(()=>{
  setFailed(false);
  if(attachment.url){setUrl(attachment.url);return;}
  if(!attachment.storagePath){setUrl('');setFailed(true);return;}
  let cancelled=false;
  void getDownloadURL(ref(storage,attachment.storagePath)).then(value=>{if(!cancelled)setUrl(value);}).catch(()=>{if(!cancelled)setFailed(true);});
  return()=>{cancelled=true;};
 },[attachment.url,attachment.storagePath]);
 const hydrated={...attachment,url};
 const mime=String(attachment.mimeType||'').toLowerCase();
 const kind=String(attachment.type||'').toLowerCase();
 const image=kind==='image'||mime.startsWith('image/');
 const audio=kind==='audio'||mime.startsWith('audio/');
 const video=kind==='video'||mime.startsWith('video/');
 const pdf=kind==='pdf'||mime==='application/pdf'||attachment.name.toLowerCase().endsWith('.pdf');
 if(failed)return <span role="status" className="text-[9px] text-[#b8283e]">{attachment.name} · indisponível</span>;
 if(!url)return <span role="status" className="text-[9px] text-[#fbf9f5]/40">{attachment.name} · carregando</span>;
 if(image)return <figure className="flex w-full max-w-[220px] flex-col gap-1"><button type="button" onClick={()=>onPreviewImage?onPreviewImage(hydrated):window.open(url,'_blank','noopener,noreferrer')} className="group relative max-h-32 cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-transparent p-0" title={`Abrir ${attachment.name}`}><img src={url} alt={attachment.name} loading="lazy" className="h-28 w-full object-cover transition-transform group-hover:scale-[1.02]"/></button><figcaption className="truncate px-1 text-left text-[9px] font-light text-[#fbf9f5]/40" title={attachment.name}>{attachment.name}</figcaption></figure>;
 if(audio)return <div className="mt-1 flex w-full max-w-xs flex-col gap-1"><audio controls preload="metadata" src={url} className="h-8 w-full opacity-80 transition-opacity hover:opacity-100"/><span className="truncate px-1 text-left text-[9px] font-light text-[#fbf9f5]/40" title={attachment.name}>{attachment.name}</span></div>;
 if(video)return <figure className="mt-1 flex w-full max-w-sm flex-col gap-1"><video controls preload="metadata" src={url} className="max-h-52 w-full rounded-lg border border-white/10 bg-black/20"/><figcaption className="truncate px-1 text-left text-[9px] font-light text-[#fbf9f5]/40" title={attachment.name}>{attachment.name}</figcaption></figure>;
 if(pdf)return <button type="button" onClick={()=>onPreviewPdf?onPreviewPdf(hydrated):window.open(url,'_blank','noopener,noreferrer')} className="mt-1 flex w-full max-w-xs cursor-pointer flex-col gap-1 bg-transparent p-0 text-left"><span className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 transition-colors hover:bg-white/10"><FileText size={14} className="shrink-0 text-[#b8283e]"/><span className="text-[9px] font-medium uppercase tracking-widest text-[#fbf9f5]/40">pdf {formatSize(attachment.sizeBytes)&&`• ${formatSize(attachment.sizeBytes)}`}</span></span><span className="truncate px-1 text-[9px] font-light text-[#fbf9f5]/40" title={attachment.name}>{attachment.name}</span></button>;
 return <a href={url} download={attachment.name} target="_blank" rel="noreferrer" className="mt-1 flex w-full max-w-xs flex-col gap-1"><span className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-left transition-colors hover:bg-white/10"><Paperclip size={14} className="shrink-0 text-white/40"/><span className="text-[9px] font-medium uppercase tracking-widest text-[#fbf9f5]/40">arquivo {formatSize(attachment.sizeBytes)&&`• ${formatSize(attachment.sizeBytes)}`}</span></span><span className="truncate px-1 text-left text-[9px] font-light text-[#fbf9f5]/40" title={attachment.name}>{attachment.name}</span></a>;
}
