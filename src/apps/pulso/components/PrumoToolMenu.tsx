'use client';
import React,{useEffect,useId,useRef,useState} from 'react';
import {ChevronDown,FileText,Receipt,Mic,SlidersHorizontal,Check} from 'lucide-react';
import styles from './PrumoToolMenu.module.css';

export type PrumoTool='records'|'fiscal'|'meetings'|'setup';
const tools=[
 {id:'records',label:'DOCUMENTOS',detail:'contratos e obrigações',Icon:FileText},
 {id:'fiscal',label:'FISCAL SIMULADO',detail:'sem validade fiscal',Icon:Receipt},
 {id:'meetings',label:'REUNIÕES',detail:'importação e resultados',Icon:Mic},
 {id:'setup',label:'CONEXÕES',detail:'estado dos motores',Icon:SlidersHorizontal},
] as const;

/** A compact pilot: hover reveals choices, only deliberate activation changes work. */
export function PrumoToolMenu({value,onChange}:{value:PrumoTool;onChange:(tool:PrumoTool)=>Promise<boolean>}){
 const[open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),hovered=useRef(false),suppressHover=useRef(false);
 const menuId=useId();const selected=tools.find(item=>item.id===value)!;
 const close=(restore=false)=>{suppressHover.current=true;hovered.current=false;setOpen(false);if(restore)trigger.current?.focus();};
 useEffect(()=>{if(!open)return;const dismiss=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){hovered.current=false;setOpen(false);}};document.addEventListener('pointerdown',dismiss);return()=>document.removeEventListener('pointerdown',dismiss);},[open]);
 function focusChoice(index:number){requestAnimationFrame(()=>root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')[index]?.focus());}
 async function choose(tool:PrumoTool){if(busy)return;if(tool===value){close(true);return;}setBusy(true);try{if(await onChange(tool))close(true);}finally{setBusy(false);}}
 return <div ref={root} className={styles.root} onPointerEnter={event=>{if(event.pointerType==='mouse'&&!open&&!suppressHover.current){hovered.current=true;setOpen(true);}}} onPointerLeave={()=>{suppressHover.current=false;if(hovered.current&&!root.current?.querySelector('[role="menu"]')?.contains(document.activeElement))close();}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))close();}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close(true);}}}>
  <button ref={trigger} type="button" className={styles.trigger} aria-label={'ferramentas PRUMO · '+selected.label} aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} onClick={()=>{if(hovered.current){hovered.current=false;return;}setOpen(value=>!value);}} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();hovered.current=false;setOpen(true);focusChoice(event.key==='ArrowUp'?tools.length-1:tools.findIndex(item=>item.id===value));}}}>
   <selected.Icon size={15} strokeWidth={1.5}/><span>{selected.label}</span><ChevronDown size={13} aria-hidden="true"/>
  </button>
  {open&&<div id={menuId} className={styles.menu} role="menu" aria-label="ferramentas PRUMO" aria-busy={busy} style={{backdropFilter:'blur(20px)',WebkitBackdropFilter:'blur(20px)'}} onKeyDown={event=>{const index=Array.from(event.currentTarget.querySelectorAll('button')).indexOf(document.activeElement as HTMLButtonElement);const next=event.key==='ArrowDown'?(index+1)%tools.length:event.key==='ArrowUp'?(index+tools.length-1)%tools.length:event.key==='Home'?0:event.key==='End'?tools.length-1:-1;if(next>=0){event.preventDefault();focusChoice(next);}}}>
   {tools.map(({id,label,detail,Icon})=><button type="button" key={id} role="menuitemradio" aria-checked={id===value} className={styles.item} disabled={busy} onClick={()=>void choose(id)}><Icon size={16} strokeWidth={1.5}/><span>{label}<small>{detail}</small></span>{id===value&&<Check size={13} aria-hidden="true"/>}</button>)}
  </div>}
 </div>;
}
