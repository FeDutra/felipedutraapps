'use client';
import React,{useEffect,useMemo,useState} from 'react';
import {workbenchFetch,workbenchURL} from '../services/workbenchTransport';
import type {MesaArtifact} from './MesaPanel';

type AutoClipOutput={clipId:string;kind:'video'|'cover'|'kit';name:string;bytes:number;sha256:string;mimeType:string;title:string;url:string};
export type AutoClipObject={schema:string;contextId:string;projectId:string;objectId:string;revision:number;status:string;durationSeconds?:number;source?:{name:string;bytes:number;sha256:string};transcript?:{name:string;bytes:number;sha256:string;engine?:string;generatedBy?:string};claims?:{asr:string;upstreamAsr:boolean;editorialSelection:string;llmCalls:number};outputs?:AutoClipOutput[];error?:string};

const label='block text-[9px] tracking-[.18em] text-white/45';
const input='mt-2 w-full bg-transparent border-b border-white/10 py-2 text-xs text-white/75 outline-none focus:border-white/25';
const button='text-[10px] tracking-[.14em] text-white/60 hover:text-white disabled:opacity-25';

async function upload(kind:'source'|'transcript',file:File,scope:{contextId:string;projectId:string;objectId:string}){
 const response=await workbenchFetch('/api/miniapps/autoclip/upload/'+kind,{method:'POST',headers:{'Content-Type':file.type||'application/octet-stream','X-Pulso-Context-Id':scope.contextId,'X-Pulso-Project-Id':scope.projectId,'X-Pulso-Object-Id':scope.objectId,'X-Pulso-File-Name':file.name},body:file});
 const data=await response.json();if(!response.ok)throw Error(data.error||'não foi possível preservar o arquivo');return data as AutoClipObject;
}
export function AutoClipPanel({contextId,projectId,onOpenMesa}:{contextId:string;projectId:string;onOpenMesa?:(artifact:MesaArtifact)=>void}){
 const storageKey='pulso:autoclip:last:'+contextId+':'+projectId;
 const[objectId,setObjectId]=useState(''),[value,setValue]=useState<AutoClipObject|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const[start,setStart]=useState('0'),[end,setEnd]=useState('60'),[title,setTitle]=useState('CORTE 01'),[caption,setCaption]=useState('');
 useEffect(()=>{let cancelled=false;const remembered=localStorage.getItem(storageKey);if(!remembered)return;setObjectId(remembered);void workbenchFetch('/api/miniapps/autoclip/status?contextId='+encodeURIComponent(contextId)+'&projectId='+encodeURIComponent(projectId)+'&objectId='+encodeURIComponent(remembered),{cache:'no-store'}).then(async response=>{if(!response.ok)return;const data=await response.json();if(!cancelled){setValue(data);if(data.durationSeconds)setEnd(String(Math.min(60,Math.floor(data.durationSeconds*10)/10)));}});return()=>{cancelled=true;};},[contextId,projectId,storageKey]);
 const scope=useMemo(()=>({contextId,projectId,objectId:objectId||crypto.randomUUID()}),[contextId,projectId,objectId]);
 async function chooseSource(file?:File){if(!file)return;setBusy('upload');setError('');try{const target={...scope,objectId:value?.source?crypto.randomUUID():scope.objectId};const next=await upload('source',file,target);setObjectId(target.objectId);localStorage.setItem(storageKey,target.objectId);setValue(next);setEnd(String(Math.min(60,Math.floor((next.durationSeconds||60)*10)/10)));}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy('');}}
 async function chooseTranscript(file?:File){if(!file)return;if(!objectId){setError('selecione o vídeo primeiro');return;}setBusy('upload');setError('');try{setValue(await upload('transcript',file,{contextId,projectId,objectId}));}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy('');}}
 async function transcribe(){if(!objectId)return;setBusy('transcribe');setError('');try{const response=await workbenchFetch('/api/miniapps/autoclip/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contextId,projectId,objectId})});const data=await response.json();if(!response.ok)throw Error(data.error||'transcrição indisponível');setValue(data);}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy('');}}
 async function render(){if(!objectId)return;setBusy('render');setError('');try{const response=await workbenchFetch('/api/miniapps/autoclip/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contextId,projectId,objectId,clips:[{start:Number(start),end:Number(end),title,caption}]})});const data=await response.json();if(!response.ok)throw Error(data.error||'processamento indisponível');setValue(data);}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy('');}}
 const videos=value?.outputs?.filter(item=>item.kind==='video')||[];
 return <section aria-label="AutoClip no RITMO" className="space-y-5 py-3">
  <header><p className="text-[9px] tracking-[.2em] text-white/40">AUTOCLIP · MOTOR LOCAL</p><p className="mt-2 text-[10px] leading-5 text-white/45">upload autorizado · fonte preservada · corte por plano explícito · nenhum envio ou publicação</p></header>
  <label className={label}>VÍDEO AUTORIZADO<input aria-label="vídeo autorizado para AutoClip" type="file" accept="video/*,.mkv" disabled={!!busy} className={input} onChange={event=>{void chooseSource(event.target.files?.[0]);event.currentTarget.value='';}}/></label>
  {value?.source&&<p className="text-[10px] text-white/55">{value.source.name} · {(value.source.bytes/1024/1024).toFixed(1)} MB · {Number(value.durationSeconds||0).toFixed(1)} s</p>}
  <div className="space-y-3"><label className={label}>LEGENDA SRT<input aria-label="legenda SRT para AutoClip" type="file" accept=".srt,application/x-subrip,text/plain" disabled={!!busy||!objectId} className={input} onChange={event=>{void chooseTranscript(event.target.files?.[0]);event.currentTarget.value='';}}/></label>
  <button type="button" className={button} disabled={!!busy||!value?.source} onClick={()=>void transcribe()}>GERAR SRT PELA ROTA PULSO ↗</button>
  <p className="text-[9px] leading-4 text-white/35">AutoClip não faz ASR neste contrato. A opção usa o transcritor PULSO já configurado e registra essa origem.</p></div>
  {value?.transcript&&<p className="text-[10px] text-white/55">{value.transcript.name} · {value.transcript.generatedBy?'TRANSCRITOR PULSO':'SRT FORNECIDO'}</p>}
  <div className="grid grid-cols-2 gap-4"><label className={label}>INÍCIO · S<input className={input} inputMode="decimal" value={start} onChange={event=>setStart(event.target.value)}/></label><label className={label}>FIM · S<input className={input} inputMode="decimal" value={end} onChange={event=>setEnd(event.target.value)}/></label></div>
  <label className={label}>TÍTULO<input className={input} value={title} maxLength={120} onChange={event=>setTitle(event.target.value)}/></label>
  <label className={label}>LEGENDA EDITORIAL<input className={input} value={caption} maxLength={500} onChange={event=>setCaption(event.target.value)}/></label>
  <button type="button" className={button} disabled={!!busy||!value?.source||!value?.transcript} onClick={()=>void render()}>{busy==='render'?'PROCESSANDO…':'PROCESSAR CORTE'}</button>
  {busy&&busy!=='render'&&<p role="status" className="text-[10px] text-white/45">{busy==='upload'?'PRESERVANDO ARQUIVO…':'TRANSCREVENDO PELA ROTA PULSO…'}</p>}
  {error&&<p role="alert" className="text-[10px] text-amber-100">{error}</p>}
  {videos.map(video=><article key={video.name} className="space-y-3"><video controls playsInline src={workbenchURL(video.url)} className="w-full max-h-56 object-contain"/><p className="text-[10px] text-white/55">{video.title} · {(video.bytes/1024/1024).toFixed(1)} MB · {video.sha256.slice(0,12)}</p><div className="flex flex-wrap gap-5"><a className={button} href={workbenchURL(video.url)} download={video.name}>BAIXAR ↗</a>{onOpenMesa&&<button type="button" className={button} onClick={()=>onOpenMesa({id:'autoclip-'+objectId,title:video.title,contextId,content:`<pulso-autoclip context-id="${contextId}" project-id="${projectId}" object-id="${objectId}" revision="${value?.revision||1}" />`})}>VER NA MESA ↗</button>}</div></article>)}
  {value?.status==='completed'&&<p className="text-[9px] leading-4 text-white/35">RITMO · objeto {objectId} · revisão {value.revision} · ASR {value.claims?.asr} · seleção {value.claims?.editorialSelection}</p>}
 </section>;
}

export function AutoClipMesa({contextId,projectId,objectId}:{contextId:string;projectId:string;objectId:string}){
 const[value,setValue]=useState<AutoClipObject|null>(null),[error,setError]=useState('');
 useEffect(()=>{let cancelled=false;void workbenchFetch('/api/miniapps/autoclip/status?contextId='+encodeURIComponent(contextId)+'&projectId='+encodeURIComponent(projectId)+'&objectId='+encodeURIComponent(objectId),{cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'objeto indisponível');if(!cancelled)setValue(data);}).catch(reason=>{if(!cancelled)setError(reason instanceof Error?reason.message:String(reason));});return()=>{cancelled=true;};},[contextId,projectId,objectId]);
 if(error)return <p role="alert">{error}</p>;if(!value)return <p role="status">abrindo corte AutoClip…</p>;
 const videos=value.outputs?.filter(item=>item.kind==='video')||[];
 return <section aria-label="resultado AutoClip na MESA" className="space-y-4"><p className="text-[10px] tracking-widest opacity-50">AUTOCLIP · RITMO · REVISÃO {value.revision}</p>{videos.map(video=><div key={video.name} className="space-y-2"><video controls playsInline src={workbenchURL(video.url)} className="w-full max-h-[60vh] object-contain"/><p className="text-xs opacity-55">{video.title} · {video.sha256.slice(0,12)}</p></div>)}<p className="text-[10px] opacity-40">mesmo objeto {objectId} · leitura da fonte RITMO · nenhuma publicação</p></section>;
}
