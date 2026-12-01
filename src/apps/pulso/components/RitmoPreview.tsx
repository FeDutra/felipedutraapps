'use client';
import React,{useEffect,useState} from 'react';
import {authService} from '../../../shared/services/authService';
import {readRitmoExport,readRitmoProject} from '../services/ritmoStore';
export function RitmoPreview({projectId,revision,contextId}:{projectId:string;revision:string;contextId:string}){
 const [value,setValue]=useState<{url:string;name:string;stale:boolean}|null>(null),[error,setError]=useState('');
 useEffect(()=>{let cancelled=false,url='';(async()=>{const user=await authService.ensurePulsoAuthReady(),scope={ownerId:user.uid,contextId};const p=await readRitmoProject(scope,projectId),out=await readRitmoExport(scope,projectId,revision);if(cancelled)return;url=URL.createObjectURL(out.blob);if(!cancelled)setValue({url,name:out.name,stale:p.revision!==revision});})().catch(e=>{if(!cancelled)setError(e.message||String(e));});return()=>{cancelled=true;if(url)URL.revokeObjectURL(url);};},[projectId,revision,contextId]);
 if(error)return <p role="alert" className="text-sm text-white/60">{error} A prévia depende do acervo local desta conta e contexto; não foi substituída por outra versão.</p>;
 if(!value)return <p className="text-xs text-white/40">abrindo a revisão…</p>;
 return <section aria-label="revisão de vídeo RITMO" className="h-full flex flex-col gap-4"><small className="text-white/40">RITMO · {revision.slice(0,8)} · {value.stale?'exportação anterior à edição salva atual':'exportação desta revisão salva'}</small><video key={value.url} controls playsInline src={value.url} className="w-full min-h-0 flex-1 object-contain"/><a href={value.url} download={value.name} className="text-xs text-white/65">[ baixar vídeo ↗ ]</a><p className="text-[10px] text-white/35">arquivo deste dispositivo · a referência preserva a revisão, sem apontar automaticamente para outra exportação</p></section>;
}
