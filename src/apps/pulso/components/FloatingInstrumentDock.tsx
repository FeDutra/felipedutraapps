'use client';
import React, {useEffect, useId, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import styles from './FloatingInstrumentDock.module.css';
export type FloatingInstrument = {id:string;label:string;icon:React.ComponentType<{size?:number;strokeWidth?:number}>;content:React.ReactNode;disabled?:boolean};
/** The instrument opens its actual controls, while the work remains mounted behind it. */
export function FloatingInstrumentDock({label,items,enabled=true}:{label:string;items:FloatingInstrument[];enabled?:boolean}) {
 const [active,setActive]=useState<string|null>(null),[position,setPosition]=useState({top:0,left:0,width:320,maxHeight:500});
 const triggers=useRef(new Map<string,HTMLButtonElement>()),panel=useRef<HTMLDivElement>(null),id=useId();
 const chosen=items.find(item=>item.id===active);
 const close=(focus=true)=>{const trigger=active?triggers.current.get(active):null;setActive(null);if(focus)trigger?.focus();};
 useEffect(()=>{if(!active)return;const sync=()=>{const rect=triggers.current.get(active)?.getBoundingClientRect();if(!rect)return;const viewport=window.visualViewport;const w=viewport?.width||innerWidth,h=viewport?.height||innerHeight,width=Math.min(340,w-24);setPosition({left:Math.max(12,Math.min(rect.left-width-12,w-width-12)),top:Math.max(12,Math.min(rect.top,h-360)),width,maxHeight:h-32});};sync();window.addEventListener('resize',sync);window.visualViewport?.addEventListener('resize',sync);const dismiss=(event:PointerEvent)=>{if(!panel.current?.contains(event.target as Node)&&![...triggers.current.values()].some(trigger=>trigger.contains(event.target as Node)))close(false);};document.addEventListener('pointerdown',dismiss);return()=>{window.removeEventListener('resize',sync);window.visualViewport?.removeEventListener('resize',sync);document.removeEventListener('pointerdown',dismiss);};},[active]);
 useEffect(()=>{if(active)panel.current?.focus();},[active]);
 useEffect(()=>{if(!enabled)setActive(null);},[enabled]);
 return <><nav className={styles.dock} aria-label={label}>{items.map(({id:key,label:caption,icon:Icon,disabled})=><button ref={el=>{if(el)triggers.current.set(key,el);else triggers.current.delete(key);}} key={key} type="button" className={styles.instrument} aria-label={caption} title={caption} aria-expanded={key===active} aria-controls={key===active?id:undefined} aria-haspopup="dialog" disabled={disabled} onClick={()=>active===key?close():setActive(key)}><Icon size={19} strokeWidth={1.4}/><span>{caption}</span></button>)}</nav>{chosen&&typeof document!=='undefined'&&createPortal(<div ref={panel} id={id} role="dialog" aria-label={chosen.label} tabIndex={-1} className={styles.panel} style={{...position,backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}}}><div className={styles.heading}><h3>{chosen.label}</h3><button type="button" aria-label={'fechar '+chosen.label} onClick={()=>close()}><X size={17}/></button></div><div className={styles.options} onClick={event=>{if((event.target as HTMLElement).closest('[data-close-instrument]'))close(false);}}>{chosen.content}</div></div>,document.body)}</>;
}
