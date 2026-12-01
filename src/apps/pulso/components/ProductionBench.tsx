'use client';
import React,{createContext,useContext,useState,useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {PanelLeft,PanelRight} from 'lucide-react';
const LibraryHost=createContext<HTMLElement|null>(null);
export function ProductionLibrary({children}:{children:React.ReactNode}){const host=useContext(LibraryHost);return host?createPortal(children,host):null;}
const ToolsHost=createContext<HTMLElement|null>(null);
const button='production-control';
export function ProductionTools({children}:{children:React.ReactNode}){const host=useContext(ToolsHost);return host?createPortal(children,host):null;}
export function ProductionBench({name,library,tools,navigation,applications,children,toolsLabel="elementos",toolsRevealKey}:{name:string;toolsLabel?:string;toolsRevealKey?:number;library:React.ReactNode;tools?:React.ReactNode;navigation?:React.ReactNode;applications?:React.ReactNode;children:React.ReactNode}){
 const[compact,setCompact]=useState(false),[mobileLeft,setMobileLeft]=useState(false),[mobileRight,setMobileRight]=useState(false);
 useEffect(()=>{const media=window.matchMedia('(max-width: 640px)'),sync=()=>setCompact(media.matches);sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync);},[]);
 const[left,setLeft]=useState(true),[right,setRight]=useState(true),[host,setHost]=useState<HTMLDivElement|null>(null),[libraryHost,setLibraryHost]=useState<HTMLDivElement|null>(null);
 useEffect(()=>{if(!toolsRevealKey)return;queueMicrotask(()=>{setRight(true);setMobileRight(true);});},[toolsRevealKey]);
 const toolsPane=useRef<HTMLElement|null>(null);
 const shownLeft=compact?mobileLeft:left,shownRight=compact?mobileRight:right;
 useEffect(()=>{if(toolsRevealKey&&compact&&shownRight)toolsPane.current?.scrollIntoView({block:"nearest",behavior:"auto"});},[toolsRevealKey,compact,shownRight]);
 return <div className="production-host"><div className="production-bench" data-left={shownLeft} data-right={shownRight}>
 <div className="production-viewbar"><button className={button} aria-label={'biblioteca '+name} aria-expanded={shownLeft} onClick={()=>compact?setMobileLeft(v=>!v):setLeft(v=>!v)}><PanelLeft size={15}/><span className="sr-only">{shownLeft?'recolher biblioteca':'abrir biblioteca'}</span></button><span className="production-work-label">mesa · {name}</span><button className={button} aria-label={'elementos '+name} aria-expanded={shownRight} onClick={()=>compact?setMobileRight(v=>!v):setRight(v=>!v)}><PanelRight size={15}/>{toolsLabel}</button></div>
 <aside aria-label={'acervo '+name} className="production-library" hidden={!shownLeft}>{applications}{library}<div ref={setLibraryHost}/></aside>
 <LibraryHost.Provider value={libraryHost}><ToolsHost.Provider value={host}><main aria-label={'trabalho '+name} className="production-work">{navigation}{children}</main></ToolsHost.Provider></LibraryHost.Provider>
 <aside ref={toolsPane} aria-label={'ferramentas '+name} className="production-tools" hidden={!shownRight}>{tools}<div ref={setHost} className="production-tool-content"/></aside>
 </div></div>;
}

/** Shared tool grammar; data panels stay owned by each editor. */
export function ProductionToolRail({label,items,value,onSelect}:{label:string;items:{id:string;label:string;ariaLabel?:string;icon:React.ComponentType<{size?:number}>}[];value?:string|null;onSelect?:(id:string)=>void}){
 const[active,setActive]=useState(items[0]?.id||'');
 return <nav aria-label={label} className="production-tool-rail">{items.map(({id,label:caption,ariaLabel,icon:Icon})=><button key={id} type="button" className="production-control production-tool-button" aria-label={ariaLabel||caption} aria-pressed={(value===undefined?active:value)===id} onClick={e=>{setActive(id);if(onSelect){onSelect(id);return;}const host=e.currentTarget.closest('.production-tools,.verbo-tools');const panel=host?.querySelector<HTMLElement>(`[data-production-panel="${id}"]`);if(panel){if(panel instanceof HTMLDetailsElement)panel.open=true;panel.scrollIntoView({block:'nearest',behavior:'smooth'});}}}><Icon size={18}/><span>{caption}</span></button>)}</nav>;
}
