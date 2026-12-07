'use client';
import React,{createContext,useContext,useState,useEffect,useRef,useId} from 'react';
import {createPortal} from 'react-dom';
import {PanelLeft,SlidersHorizontal,Square,X} from 'lucide-react';
import styles from './ProductionBench.module.css';
const LibraryHost=createContext<HTMLElement|null>(null);
export function ProductionLibrary({children}:{children:React.ReactNode}){const host=useContext(LibraryHost);return host?createPortal(children,host):null;}
const ToolsHost=createContext<HTMLElement|null>(null);
const button='production-control';
export function ProductionTools({children}:{children:React.ReactNode}){const host=useContext(ToolsHost);return host?createPortal(children,host):null;}
export function ProductionBench({name,library,tools,navigation,applications,children,toolsLabel="elementos",toolsRevealKey}:{name:string;toolsLabel?:string;toolsRevealKey?:number;library:React.ReactNode;tools?:React.ReactNode;navigation?:React.ReactNode;applications?:React.ReactNode;children:React.ReactNode}){
 const[compact,setCompact]=useState(false),[mobilePane,setMobilePane]=useState<'work'|'library'|'tools'>('work');
 const benchRef=useRef<HTMLDivElement|null>(null),paneId=useId();
 useEffect(()=>{const el=benchRef.current;if(!el)return;const sync=()=>setCompact(el.clientWidth<=760);sync();const observer=new ResizeObserver(sync);observer.observe(el);return()=>observer.disconnect();},[]);
 const[left,setLeft]=useState(true),[right,setRight]=useState(false),[host,setHost]=useState<HTMLDivElement|null>(null),[libraryHost,setLibraryHost]=useState<HTMLDivElement|null>(null);
 useEffect(()=>{if(!toolsRevealKey)return;queueMicrotask(()=>{setRight(true);setMobilePane('tools');});},[toolsRevealKey]);
 const toolsPane=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(!right&&mobilePane!=='tools')return;const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setRight(false);setMobilePane('work');}};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);},[right,mobilePane]);
 const shownLeft=compact?mobilePane==='library':left,shownRight=compact?mobilePane==='tools':right;
 return <div className={"production-host "+styles.host} ref={benchRef}><div className="production-bench" data-compact={compact} data-pane={mobilePane} data-left={shownLeft} data-right={shownRight}>
 {compact?<nav className="production-viewbar production-mobile-nav" aria-label={'painéis '+name}>
 {([{id:'library',label:'acervo',Icon:PanelLeft},{id:'work',label:'mesa',Icon:Square},{id:'tools',label:toolsLabel,Icon:SlidersHorizontal}] as const).map(({id,label,Icon})=>id==='work'&&mobilePane==='work'&&navigation?<div key={id} className="production-mobile-current">{navigation}</div>:<button type="button" key={id} className={button} aria-label={label+' '+name} aria-pressed={mobilePane===id} aria-controls={paneId+'-'+id} onClick={()=>setMobilePane(current=>current===id?'work':id)}><Icon size={16}/><span className={id==='work'?undefined:'sr-only'}>{label}</span></button>)}
 </nav>:<div className="production-viewbar"><button className={button} aria-label={'biblioteca '+name} aria-expanded={shownLeft} onClick={()=>setLeft(v=>!v)}><PanelLeft size={15}/><span className="sr-only">{shownLeft?'recolher biblioteca':'abrir biblioteca'}</span></button></div>}<button type="button" className={button+' '+styles.toolsTrigger} aria-label={'instrumentos '+name} title={toolsLabel} aria-expanded={shownRight} onClick={()=>compact?setMobilePane(v=>v==='tools'?'work':'tools'):setRight(v=>!v)}><SlidersHorizontal size={19}/><span>{toolsLabel}</span></button>
 <aside id={paneId+'-library'} aria-label={'acervo '+name} className="production-library" hidden={!shownLeft}>{applications}{library}<div ref={setLibraryHost}/></aside>
 <LibraryHost.Provider value={libraryHost}><ToolsHost.Provider value={host}><main id={paneId+'-work'} hidden={compact&&mobilePane==='library'} aria-label={'trabalho '+name} className="production-work">{!compact&&navigation}{children}</main></ToolsHost.Provider></LibraryHost.Provider>
 <aside id={paneId+'-tools'} ref={toolsPane} aria-label={'ferramentas '+name} className="production-tools" hidden={!shownRight} style={{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}}><div className={styles.toolsHeading}><span>{toolsLabel}</span><button type="button" className={button} aria-label={'fechar instrumentos '+name} onClick={()=>{setRight(false);setMobilePane('work');}}><X size={18}/></button></div>{tools}<div ref={setHost} className="production-tool-content"/></aside>
 </div></div>;
}

/** Shared tool grammar; data panels stay owned by each editor. */
export function ProductionToolRail({label,items,value,onSelect}:{label:string;items:{id:string;label:string;ariaLabel?:string;icon:React.ComponentType<{size?:number}>}[];value?:string|null;onSelect?:(id:string)=>void}){
 const[active,setActive]=useState(items[0]?.id||'');
 return <nav aria-label={label} className="production-tool-rail">{items.map(({id,label:caption,ariaLabel,icon:Icon})=><button key={id} type="button" className="production-control production-tool-button" aria-label={ariaLabel||caption} aria-pressed={(value===undefined?active:value)===id} onClick={e=>{setActive(id);if(onSelect){onSelect(id);return;}const host=e.currentTarget.closest('.production-tools,.verbo-tools');const panel=host?.querySelector<HTMLElement>(`[data-production-panel="${id}"]`);if(panel){if(panel instanceof HTMLDetailsElement)panel.open=true;panel.scrollIntoView({block:'nearest',behavior:'smooth'});}}}><Icon size={18}/><span>{caption}</span></button>)}</nav>;
}
