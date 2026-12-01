'use client';
import React from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
/** Draw the canonical overlapping-squares glyph without depending on OS font coverage. */
export function MiniappGlyph({glyph}:{glyph:string}) {
 return glyph==='⧉'
  ? <svg data-agent-glyph={glyph} aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" className="inline-block mr-3 align-[-.1em]" fill="none" stroke="currentColor" strokeWidth="1"><path d="M9 3h12v12H9zM3 9h12v12H3z"/></svg>
  : <span data-agent-glyph={glyph} aria-hidden="true" className="mr-3">{glyph}</span>;
}
export function MiniappHeader({glyph,name,description,contextLabel='PULSO',onClose,disabled=false,headingRef,children}:{glyph?:string;name:string;description:string;contextLabel?:string;onClose:()=>void;disabled?:boolean;headingRef?:React.Ref<HTMLHeadingElement>;children?:React.ReactNode}){
 const resolvedGlyph=glyph??Object.values(AGENT_IDENTITIES).find(identity=>identity.name.toUpperCase()===name.toUpperCase())?.glyph;
 return <header className="miniapp-header flex items-start justify-between gap-4 px-6 md:px-9 pt-7 pb-6 shrink-0"><div className="min-w-0"><p className="font-mono text-[9px] tracking-[0.25em] text-white/40 mb-3">{contextLabel}</p><h2 ref={headingRef} tabIndex={-1} className="font-light text-3xl tracking-[0.12em] outline-none uppercase">{resolvedGlyph&&<MiniappGlyph glyph={resolvedGlyph}/>}{name}</h2><p className="miniapp-description text-xs font-light text-white/55 mt-3">{description}</p></div><div className="flex flex-wrap gap-4 justify-end items-center">{children}<button aria-label="voltar à conversa" className="miniapp-back bg-transparent border-none p-0 text-xs font-light tracking-wider text-white/65 hover:text-white disabled:opacity-25" onClick={onClose} disabled={disabled}><ChevronLeft aria-hidden="true" size={18}/><span>voltar à conversa</span></button></div></header>;
}

export function MiniappExpand({name,expanded,onExpand}:{name:string;expanded:boolean;onExpand:()=>void}){
 return <button className="p-1.5 text-white/50 hover:text-white transition-colors bg-transparent border-none cursor-pointer flex items-center justify-center" aria-label={(expanded?'recolher ':'ampliar ')+name} title={expanded?'recolher':'ampliar'} aria-expanded={expanded} onClick={onExpand}>{expanded?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}</button>;
}
