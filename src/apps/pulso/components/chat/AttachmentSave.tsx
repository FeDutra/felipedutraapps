'use client';
import React from 'react';
import {Download,Share2} from 'lucide-react';
import type {RenderableAttachment} from './MessageAttachments';

export type PreparedOriginal={file:File;url:string};
export async function prepareOriginal(attachment:RenderableAttachment,signal?:AbortSignal):Promise<PreparedOriginal>{
  if(!attachment.url)throw new Error('original indisponível');
  const response=await fetch(attachment.url,{credentials:'omit',signal});
  if(!response.ok)throw new Error('não foi possível carregar o original');
  const blob=await response.blob();
  if(!blob.size||attachment.sizeBytes&&blob.size!==attachment.sizeBytes)throw new Error('arquivo incompleto; tente novamente');
  const file=new File([blob],attachment.name,{type:attachment.mimeType||blob.type||'application/octet-stream'});
  return{file,url:URL.createObjectURL(blob)};
}

/** Called directly by the gesture, with bytes already prepared. No await before share. */
export function savePrepared(original:PreparedOriginal,onStatus:(status:string)=>void,share=false){
  if(share&&navigator.canShare?.({files:[original.file]})){
    void navigator.share({files:[original.file]}).then(()=>onStatus('compartilhamento concluído')).catch(error=>{onStatus(error?.name==='AbortError'?'':'não foi possível compartilhar; tente baixar o original');});
    return;
  }
  const anchor=document.createElement('a');anchor.href=original.url;anchor.download=original.file.name;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  onStatus('download solicitado');
}

export function AttachmentSave({original,status,onStatus}:{original?:PreparedOriginal;status?:string;onStatus:(status:string)=>void}){
  const share=Boolean(original&&typeof navigator!=='undefined'&&navigator.canShare?.({files:[original.file]}));
  return <div className="flex flex-wrap items-center justify-end gap-3 text-[10px]">
    {status&&<span role="status">{status}</span>}
    {share&&<button type="button" disabled={!original} onClick={()=>original&&savePrepared(original,onStatus,true)} className="inline-flex min-h-11 items-center gap-2 disabled:opacity-30" aria-label="salvar ou compartilhar arquivo"><Share2 size={16}/>salvar / compartilhar</button>}
    <button type="button" disabled={!original} onClick={()=>original&&savePrepared(original,onStatus)} className="inline-flex min-h-11 items-center gap-2 disabled:opacity-30" aria-label="baixar original"><Download size={16}/>{original?'baixar original':'preparando arquivo'}</button>
  </div>;
}
