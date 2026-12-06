'use client';
import React from 'react';
import {Download,Share2} from 'lucide-react';
import {isTauri,invoke} from '@tauri-apps/api/core';
import {useNativeAttachmentHttp} from '../../lib/attachmentTransport';
import type {RenderableAttachment} from './MessageAttachments';

export type PreparedOriginal={file:File;url:string};
export async function prepareOriginal(attachment:RenderableAttachment,signal?:AbortSignal):Promise<PreparedOriginal>{
  if(!attachment.url)throw new Error('original indisponível');
  const fetchOriginal=useNativeAttachmentHttp(attachment.url,isTauri())?(await import('@tauri-apps/plugin-http')).fetch:fetch;
  const response=await fetchOriginal(attachment.url,{credentials:'omit',signal});
  if(!response.ok)throw new Error('não foi possível carregar o original');
  const blob=await response.blob();
  if(!blob.size||attachment.sizeBytes&&blob.size!==attachment.sizeBytes)throw new Error('arquivo incompleto; tente novamente');
  const file=new File([blob],attachment.name,{type:attachment.mimeType||blob.type||'application/octet-stream'});
  return{file,url:URL.createObjectURL(blob)};
}

/** Called directly by the gesture, with bytes already prepared. No await before share. */
export function savePrepared(original:PreparedOriginal,onStatus:(status:string)=>void,share=false){
  if(isTauri()){
    onStatus('escolha onde salvar');
    void saveNativeOriginal(original.file).then(receipt=>onStatus(receipt.status==='cancelled'?'':`salvo · ${receipt.name||original.file.name}`)).catch(error=>onStatus(error instanceof Error?error.message:String(error)||'não foi possível salvar o original'));
    return;
  }
  if(share&&navigator.canShare?.({files:[original.file]})){
    void navigator.share({files:[original.file]}).then(()=>onStatus('compartilhamento concluído')).catch(error=>{onStatus(error?.name==='AbortError'?'':'não foi possível compartilhar; tente baixar o original');});
    return;
  }
  const anchor=document.createElement('a');anchor.href=original.url;anchor.download=original.file.name;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  onStatus('download solicitado');
}

export async function saveNativeOriginal(file:File):Promise<{status:'saved'|'cancelled';name?:string;sizeBytes:number}>{
  if(file.size>64*1024*1024)throw new Error('arquivo maior que 64 MB; use a versão web');
  const bytes=new Uint8Array(await file.arrayBuffer());
  let binary='';
  for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
  const receipt=await invoke<{status:'saved'|'cancelled';name?:string;sizeBytes:number}>('attachment_save_original',{fileName:file.name,base64Data:btoa(binary)});
  if(receipt.status!=='cancelled'&&(receipt.status!=='saved'||receipt.sizeBytes!==file.size))throw new Error('o salvamento não foi confirmado');
  return receipt;
}

export function AttachmentSave({original,status,onStatus}:{original?:PreparedOriginal;status?:string;onStatus:(status:string)=>void}){
  const share=Boolean(!isTauri()&&original&&typeof navigator!=='undefined'&&navigator.canShare?.({files:[original.file]}));
  return <div className="flex flex-wrap items-center justify-end gap-3 text-[10px]">
    {status&&<span role="status">{status}</span>}
    {share&&<button type="button" disabled={!original} onClick={()=>original&&savePrepared(original,onStatus,true)} className="inline-flex min-h-11 items-center gap-2 disabled:opacity-30" aria-label="salvar ou compartilhar arquivo"><Share2 size={16}/>salvar / compartilhar</button>}
    <button type="button" disabled={!original} onClick={()=>original&&savePrepared(original,onStatus)} className="inline-flex min-h-11 items-center gap-2 disabled:opacity-30" aria-label={isTauri()?'salvar original':'baixar original'}><Download size={16}/>{original?(isTauri()?'salvar original':'baixar original'):'preparando arquivo'}</button>
  </div>;
}
