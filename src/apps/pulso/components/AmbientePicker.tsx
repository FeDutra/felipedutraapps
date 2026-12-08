'use client';
import {useClientProfiles} from './ClientProfiles';
import {navigationIsCommitting} from '../lib/navigationMotion';
import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {motion,useReducedMotion} from 'framer-motion';
import {CenteredDock} from './CenteredDock';
import {Orbit,X} from 'lucide-react';
import {AMBIENTES,AMBIENTE_LABELS,type AmbienteView} from '../lib/ambientes';

// Família abstrata v0.3; a proposta anterior está preservada em proof/ambientes-centered-v03.
export function AmbienteGlyph({id,size=18}:{id:AmbienteView;size?:number}){
 if(id==='self')return <Orbit size={size} strokeWidth={1}/>;
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className={id==='home'?'pulso-home-glyph':undefined} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {id==='principal'&&<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1"/></>}
  {id==='business'&&<><path d="M12 2v20M2 12h20"/><path d="m12 5 7 7-7 7-7-7Z"/></>}
  {id==='studio'&&<><circle cx="12" cy="12" r="3"/><path d="M5 5a10 10 0 0 1 14 0M19 19a10 10 0 0 1-14 0M5 5v6M19 19v-6"/></>}
  {id==='home'&&<><path d="M2 18a10 10 0 0 1 20 0M7 18a5 5 0 0 1 10 0"/><circle cx="12" cy="18" r="1.2"/></>}
  {id==='out'&&<><circle cx="8" cy="16" r="3"/><path d="m10 14 9-9M13 5h6v6M3 7a14 14 0 0 1 14 14"/></>}
 </svg>;
}
export function AmbientePicker({view,onChange,onClose}:{view:AmbienteView;onChange:(id:AmbienteView)=>void;onClose:()=>void}){
 const {profile}=useClientProfiles();
 const reducedMotion=useReducedMotion();
 const root=useRef<HTMLDivElement>(null),close=useRef(onClose);
 useEffect(()=>{close.current=onClose;},[onClose]);
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null;
  (root.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]:not(:disabled)') || root.current?.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close.current();if(e.key==='Tab'){const nodes=[...root.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];const index=nodes.indexOf(document.activeElement as HTMLButtonElement);e.preventDefault();nodes[(index+(e.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus();}};
  document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous?.focus();};
 },[]);
 if(typeof document==='undefined')return null;
 // Portal removes the transformed/filtered header as the fixed-position containing block.
 return createPortal(<motion.div ref={root} role="dialog" aria-modal="true" aria-label="ambientes" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0,transition:{duration:0}}} transition={{duration:navigationIsCommitting()||reducedMotion?0:.52,ease:[0.4,0,0.2,1]}} className="fixed inset-0 z-[120] pulso-surface-glass pulso-glass-screen pulso-ambiente-lens" onClick={onClose}>
  <button aria-label="fechar ambientes" className="absolute right-8 top-8 text-white/50 hover:text-white" onClick={onClose}><X size={18} strokeWidth={1}/></button>
  <CenteredDock title="AMBIENTES" label="selecionar ambiente">{AMBIENTES.map(id=>{const available=profile.ambienteIds.includes(id);return <button key={id} disabled={!available} aria-label={AMBIENTE_LABELS[id]+(available?'':' · não habilitado')} aria-pressed={available&&view===id} onClick={event=>{event.stopPropagation();if(available)onChange(id);}} className={'pulso-dock-item transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/50 '+(!available?'pulso-ambiente-unavailable cursor-default':view===id?'text-white drop-shadow-[0_0_16px_#ffffff55] animate-pulse pulso-ambiente-selected':'text-white/45 hover:text-white')}><span className="pulso-dock-glyph"><AmbienteGlyph id={id} size={available?38:30}/></span><span className={'pulso-dock-name tracking-[.2em] uppercase '+(available?'text-[11px]':'text-[10px]')}>{AMBIENTE_LABELS[id]}</span><span className="pulso-dock-description text-[8px] font-light tracking-wide">{available?'':'não habilitado'}</span></button>;})}</CenteredDock>
 </motion.div>,document.body);
}
