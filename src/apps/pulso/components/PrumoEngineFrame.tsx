'use client';
import {BenchConnectionsButton} from './BenchConnections';
import React,{useEffect,useRef,useState} from 'react';
import {Library,ChevronLeft,X,Activity} from 'lucide-react';
import {AgentGlyph} from './AgentGlyph';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
import {PrumoFloatingTools} from './PrumoFloatingTools';
import styles from './PrumoImmersive.module.css';
/** Same pilot surface for the existing engines; no changes to their contracts. */
export function PrumoEngineFrame({label,library,tools,children,onClose}:{label:string;library:React.ReactNode;tools:React.ReactNode;children:React.ReactNode;onClose:()=>void}){
 const[open,setOpen]=useState(false);const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 const close=()=>{setOpen(false);trigger.current?.focus();};
 useEffect(()=>{setOpen(false);},[label]);
 useEffect(()=>{if(open)panel.current?.focus();},[open]);
 return <section aria-label="bancada PRUMO" className={styles.workspace} data-prumo-engine-frame={label} onPointerDown={e=>{if(open&&!panel.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))setOpen(false);}}>
  <div className={styles.identity}><span className={styles.identityName}><AgentGlyph glyph={AGENT_IDENTITIES.administrativo.glyph}/><span>PRUMO</span></span><small>{label}</small></div>
  <button ref={trigger} type="button" className={styles.libraryTrigger+' '+styles.circle} aria-label="acervo PRUMO" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(v=>!v)}><Library size={20}/></button>
  <button type="button" className={styles.close+' '+styles.circle} aria-label="voltar aos agentes" onClick={onClose}><ChevronLeft size={22}/></button>
  <div style={{position:'absolute',right:18,top:68,zIndex:4}}><BenchConnectionsButton bench="prumo" compact/></div>
  <main className={styles.surface} aria-label="trabalho PRUMO">{children}</main>
  {open&&<div ref={panel} role="dialog" aria-label="acervo PRUMO" tabIndex={-1} className={styles.libraryPanel} style={{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}}><div className={styles.panelHeading}><span>aplicativos</span><button aria-label="fechar acervo PRUMO" onClick={close}><X size={18}/></button></div>{library}</div>}
  <PrumoFloatingTools items={[{id:'state',label:'estado',icon:Activity,content:tools}]}/>
 </section>;
}
