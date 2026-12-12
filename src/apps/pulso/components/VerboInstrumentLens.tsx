'use client';
import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import styles from './VerboPilot.module.css';

type Instrument={id:string;label:string;icon:React.ComponentType<{size?:number;strokeWidth?:number}>};
/** Controlled lens: the editor and its selection stay mounted when tools change. */
export function VerboInstrumentLens({items,value,onSelect,children}:{items:Instrument[];value:string|null;onSelect:(id:string|null)=>void;children:React.ReactNode}){
 const id=useId(),rail=useRef<HTMLElement>(null),panel=useRef<HTMLDivElement>(null),buttons=useRef(new Map<string,HTMLButtonElement>());
 const [position,setPosition]=useState({top:0,left:0,width:280,maxHeight:400});
 const selected=items.find(item=>item.id===value);
 const close=(focus=true)=>{const trigger=value?buttons.current.get(value):null;onSelect(null);if(focus)trigger?.focus();};
 useEffect(()=>{
  if(!value)return;
  const sync=()=>{const trigger=buttons.current.get(value),root=rail.current?.closest('[data-verbo-pilot]');if(!trigger||!root)return;const r=trigger.getBoundingClientRect(),bounds=root.getBoundingClientRect(),viewport=window.visualViewport,w=viewport?.width||innerWidth,h=viewport?.height||innerHeight,top=Math.max(12,bounds.top),bottom=Math.min(h-12,bounds.bottom),compact=bounds.width<=760,width=Math.max(120,Math.min(350,bounds.width-32,w-32)),left=compact?bounds.left+(bounds.width-width)/2:Math.max(bounds.left+12,Math.min(r.left-width-12,bounds.right-width-12));setPosition({left:Math.max(12,Math.min(left,w-width-12)),top,width,maxHeight:Math.max(100,(compact?Math.min(bottom,r.top-12):bottom)-top)});};
  sync();panel.current?.focus();
  const root=rail.current?.closest('[data-verbo-pilot]'),resize=new ResizeObserver(sync);
  if(root)resize.observe(root);
  const visibility=new MutationObserver(()=>{if(root?.closest('[inert],[aria-hidden="true"],[data-studio-hidden="true"]'))close(false);});
  for(let node=root?.parentElement;node;node=node.parentElement)visibility.observe(node,{attributes:true,attributeFilter:['inert','aria-hidden','data-studio-hidden']});
  const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!rail.current?.contains(e.target as Node))close(false);};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();close();}};
  window.addEventListener('resize',sync);window.visualViewport?.addEventListener('resize',sync);window.visualViewport?.addEventListener('scroll',sync);document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{resize.disconnect();visibility.disconnect();window.removeEventListener('resize',sync);window.visualViewport?.removeEventListener('resize',sync);window.visualViewport?.removeEventListener('scroll',sync);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[value,onSelect]);
 return <><nav ref={rail} className={styles.rail} aria-label="instrumentos VERBO">{items.map(({id:key,label,icon:Icon})=><button key={key} ref={el=>{if(el)buttons.current.set(key,el);else buttons.current.delete(key);}} className={styles.instrument} style={{backdropFilter:'blur(16px)',WebkitBackdropFilter:'blur(16px)'}} type="button" title={label} aria-label={label+' VERBO'} aria-expanded={value===key} aria-controls={value===key?id:undefined} aria-haspopup="dialog" onClick={()=>value===key?close():onSelect(key)}><Icon size={19} strokeWidth={1.4}/><span>{label}</span></button>)}</nav>
 {selected&&typeof document!=='undefined'&&createPortal(<div ref={panel} id={id} role="dialog" aria-label={selected.label+' VERBO'} tabIndex={-1} className={styles.lens} style={{...position,backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}}><div className={styles.heading}><h3>{selected.label}</h3><button type="button" aria-label={'fechar '+selected.label+' VERBO'} onClick={()=>close()}><X size={18}/></button></div><div className={styles.options}>{children}</div></div>,document.body)}</>;
}
