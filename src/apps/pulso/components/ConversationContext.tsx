'use client';
import {AgentGlyph} from './AgentGlyph';
import React,{useState} from 'react';
import {ContextGlass} from './ContextGlass';
import {AnimatePresence} from 'framer-motion';
import type {PulsoContextNode} from '../types/pulso.types';
import {DOCK_BENCHES,type DockBenchId} from '../lib/ambienteDocks';
import {AGENT_IDENTITIES,resolveAssistantIdentity} from '../lib/assistantIdentity';
import {relationSummary,validLink,type ConversationLink} from '../lib/contextRelations';
import {useContextRelations} from './ContextRelationsProvider';
export const relationButton='bg-transparent border-none text-xs text-white/60 hover:text-white py-2 disabled:opacity-30';
export const relationField='w-full min-w-0 bg-transparent text-white/80 text-xs py-3 outline-none';
export const benchName=(id:DockBenchId)=>AGENT_IDENTITIES[DOCK_BENCHES[id].agent].name;
export function BenchChoices({value,onChange}:{value:DockBenchId[];onChange:(v:DockBenchId[])=>void}){return <div aria-label="bancadas vinculadas" className="flex flex-wrap gap-x-5 gap-y-1">{(Object.keys(DOCK_BENCHES) as DockBenchId[]).map(b=><button type="button" key={b} aria-pressed={value.includes(b)} className={relationButton+(value.includes(b)?' font-medium underline underline-offset-4':'')} onClick={()=>onChange(value.includes(b)?value.filter(v=>v!==b):[...value,b])}><span aria-hidden><AgentGlyph glyph={AGENT_IDENTITIES[DOCK_BENCHES[b].agent].glyph}/> </span>{benchName(b)}</button>)}</div>;}
export function ConversationBadges({node}:{node:PulsoContextNode}){const{graph}=useContextRelations();const ref=relationSummary(graph,node);if(!ref)return null;const title=[ref.project?.name,ref.work?.name,...ref.benches.map(benchName)].filter(Boolean).join(' · ');return <span data-context-badges={node.contextId} title={title} className="text-[8px] text-white/45 truncate max-w-24 shrink-0">{ref.benches.length?ref.benches.map(b=><AgentGlyph key={b} glyph={AGENT_IDENTITIES[DOCK_BENCHES[b].agent].glyph} className="mr-1"/>):'↳'}</span>;}
function LinkEditor({node,areaName,onOrganize}:{node:PulsoContextNode;areaName:string;onOrganize:()=>void}){
 const{graph,update,error,ready}=useContextRelations();const[link,setLink]=useState<ConversationLink>(()=>graph.links[node.contextId]||{areaId:node.areaId,projectId:'',workId:'',benches:[]});
 const projects=graph.projects.filter(p=>p.areaId===node.areaId),works=graph.works.filter(w=>w.projectId===link.projectId);
 const identity=resolveAssistantIdentity(node as unknown as Record<string,unknown>,node.openclawSessionKey);
 const save=(next:ConversationLink)=>{setLink(next);update(g=>({...g,links:{...g.links,[node.contextId]:validLink(g,node.areaId,{...next,manual:true})}}));};
 return <div className="space-y-4"><p className="text-sm text-white/85">{areaName} <span className="text-white/35">/ {node.label}</span></p><p className="text-[10px] text-white/45">conversando com {identity.name} · os vínculos abaixo não mudam a interlocutora</p>
 <label className="block text-[10px] text-white/50">projeto<select autoFocus aria-label="projeto da conversa" className={relationField} value={link.projectId} onChange={e=>save({...link,projectId:e.target.value,workId:''})}><option value="">conversa geral da área</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}{p.demo?' · demonstração':''}</option>)}</select></label>
 <label className="block text-[10px] text-white/50">trabalho<select aria-label="trabalho da conversa" className={relationField} value={link.workId} disabled={!link.projectId} onChange={e=>{const w=works.find(w=>w.id===e.target.value);save({...link,workId:e.target.value,benches:w?[...w.benches]:link.benches});}}><option value="">conversa geral do projeto</option>{works.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
 <div><p className="text-[10px] text-white/45 mb-2">bancadas envolvidas · opcional</p><BenchChoices value={link.benches} onChange={benches=>save({...link,benches})}/></div>
 <p className="text-[10px] text-white/45 leading-5">O vínculo acompanha esta conversa, não muda a bancada aberta e não envia pedidos. Salvo nesta conta e neste navegador.</p>
 {error&&<div><p role="alert" className="text-xs text-amber-100">{error}</p><button className={relationButton} onClick={()=>save(link)}>tentar salvar novamente</button></div>}
 <p role="status" className="text-[10px] text-white/45">{!error&&ready?'alterações salvas ao selecionar':''}</p><div className="flex flex-wrap gap-5"><button className={relationButton} onClick={onOrganize}>ver organização da área</button></div><details><summary className={relationButton+' cursor-pointer'}>outras ações</summary><button className={relationButton} onClick={()=>save({areaId:node.areaId,projectId:'',workId:'',benches:[],manual:true})}>limpar vínculos da conversa</button><p className="text-[10px] text-white/40">preserva o histórico e a área; não volta a preencher esta conversa automaticamente</p></details></div>;
}
export function ConversationContextControl({node,areaName,onOrganize}:{node:PulsoContextNode;areaName:string;onOrganize:()=>void}){
 const[open,setOpen]=useState(false);const{graph,ready,error}=useContextRelations();const ref=relationSummary(graph,node);
 const label=[ref?.project?.name,ref?.work?.name,...(ref?.benches||[]).map(benchName)].filter(Boolean).join(' · ');
 const trigger=React.useRef<HTMLButtonElement>(null);const close=()=>{setOpen(false);trigger.current?.focus();};
 return <><button ref={trigger} type="button" aria-label="contexto da conversa" aria-expanded={open} disabled={!ready&&!error} data-context-revision="v1" onClick={()=>setOpen(v=>!v)} className="max-w-full truncate text-[10px] tracking-wide text-white/45 hover:text-white bg-transparent border-none">[ {label||'contexto · área, projeto e bancadas'} ]</button>
 <AnimatePresence>{open&&<ContextGlass label="contexto da conversa" onClose={close}><div className="flex justify-between mb-5"><span className="text-[10px] tracking-[.2em] text-white/45">CONTEXTO</span><button className={relationButton} onClick={close} aria-label="fechar contexto">fechar</button></div><LinkEditor key={node.contextId} node={node} areaName={areaName} onOrganize={()=>{close();onOrganize();}}/></ContextGlass>}</AnimatePresence></>;
}
