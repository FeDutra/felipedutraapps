'use client';
import React,{useEffect,useId,useRef,useState} from 'react';
import {SlidersHorizontal,X} from 'lucide-react';
import type {FloatingInstrument} from './FloatingInstrumentDock';
import styles from './PrumoImmersive.module.css';

/** A bounded pilot: the document owns the surface; tools reveal around one hub. */
export function PrumoFloatingTools({items,enabled=true}:{items:FloatingInstrument[];enabled?:boolean}){
 const[open,setOpen]=useState(false),[active,setActive]=useState<string|null>(null);
 const root=useRef<HTMLDivElement>(null),hub=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),buttons=useRef(new Map<string,HTMLButtonElement>()),id=useId();
 const chosen=items.find(item=>item.id===active);
 const closePanel=(focus=true)=>{const trigger=active?buttons.current.get(active):null;setActive(null);if(focus)trigger?.focus();};
 useEffect(()=>{if(!enabled){setOpen(false);setActive(null);}},[enabled]);
 useEffect(()=>{if(active)panel.current?.focus();},[active]);
 useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){setActive(null);setOpen(false);}};
 // A successful save disables its focused button; browsers may move focus to
 // body. Escape must still close the local lens, without capturing editor keys.
 const escaped=(event:KeyboardEvent)=>{if(event.key!=='Escape'||event.defaultPrevented||document.activeElement!==document.body)return;event.preventDefault();if(active)closePanel();else{setOpen(false);hub.current?.focus();}};
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escaped);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escaped);};},[open,active]);
 const positions=[[-84,-46],[-34,-111],[34,-111],[84,-46]];
 return <div ref={root} className={styles.tools} data-prumo-radial={open?'open':'closed'} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(active)closePanel();else{setOpen(false);hub.current?.focus();}}}}>
  {open&&<nav aria-label="instrumentos PRUMO" className={styles.constellation}>{items.map(({id:key,label,icon:Icon,disabled},index)=><button type="button" ref={el=>{if(el)buttons.current.set(key,el);else buttons.current.delete(key);}} key={key} className={styles.satellite+' '+styles.circle} style={{'--tool-x':positions[index]?.[0]+'px','--tool-y':positions[index]?.[1]+'px'} as React.CSSProperties} title={label} aria-label={label} aria-expanded={active===key} aria-haspopup="dialog" aria-controls={active===key?id:undefined} disabled={disabled} onClick={()=>active===key?closePanel():setActive(key)}><Icon size={21} strokeWidth={1.35}/><span className={styles.toolCaption}>{label}</span></button>)}</nav>}
  {chosen&&<div ref={panel} id={id} tabIndex={-1} role="dialog" aria-label={chosen.label} className={styles.toolPanel} style={{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}}>
   <div className={styles.panelHeading}><span>{chosen.label}</span><button type="button" aria-label={'fechar '+chosen.label} onClick={()=>closePanel()}><X size={18}/></button></div>
   <div className={styles.options} onClick={event=>{if((event.target as HTMLElement).closest('[data-close-instrument]')){setActive(null);setOpen(false);}}}>{chosen.content}</div>
  </div>}
  <button ref={hub} type="button" className={styles.hub+' '+styles.circle} aria-label={open?'recolher instrumentos PRUMO':'abrir instrumentos PRUMO'} aria-expanded={open} disabled={!items.length} onClick={()=>{setOpen(value=>!value);setActive(null);}}>{open?<X size={22} strokeWidth={1.35}/>:<SlidersHorizontal size={21} strokeWidth={1.35}/>}</button>
 </div>;
}
