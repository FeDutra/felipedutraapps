'use client';
import React,{createContext,useContext,useState,useEffect,useRef,useId,useCallback,useMemo} from 'react';
import {createPortal} from 'react-dom';
import {PanelLeft,SlidersHorizontal,X} from 'lucide-react';
import styles from './ProductionBench.module.css';
const LibraryHost=createContext<HTMLElement|null>(null);
export function ProductionLibrary({children}:{children:React.ReactNode}){const host=useContext(LibraryHost);return host?createPortal(children,host):null;}
const ToolsHost=createContext<HTMLElement|null>(null);
const RailHost=createContext<HTMLElement|null>(null);
type ToolControls={isOpen:boolean;open:(id:string,trigger:HTMLElement)=>void;close:(restore?:boolean)=>void;register:()=>()=>void};
const ToolControlsContext=createContext<ToolControls|null>(null);
const button='production-control';
export function ProductionTools({children}:{children:React.ReactNode}){const host=useContext(ToolsHost);return host?createPortal(children,host):null;}
export function ProductionBench({name,library,tools,navigation,applications,children,toolsLabel="elementos",toolsRevealKey}:{name:string;toolsLabel?:string;toolsRevealKey?:number;library:React.ReactNode;tools?:React.ReactNode;navigation?:React.ReactNode;applications?:React.ReactNode;children:React.ReactNode}){
 const[compact,setCompact]=useState(false),[mobileLibrary,setMobileLibrary]=useState(false);
 const benchRef=useRef<HTMLDivElement|null>(null),paneId=useId();
 useEffect(()=>{const el=benchRef.current;if(!el)return;const sync=()=>setCompact(el.clientWidth<=760);sync();const observer=new ResizeObserver(sync);observer.observe(el);return()=>observer.disconnect();},[]);
 const[left,setLeft]=useState(true),[right,setRight]=useState(false),[railCount,setRailCount]=useState(0),[host,setHost]=useState<HTMLDivElement|null>(null),[libraryHost,setLibraryHost]=useState<HTMLDivElement|null>(null),[railHost,setRailHost]=useState<HTMLDivElement|null>(null);
 const toolsPane=useRef<HTMLElement|null>(null),toolDock=useRef<HTMLDivElement|null>(null),lastTrigger=useRef<HTMLElement|null>(null);
 const closeTools=useCallback((restore=true)=>{setRight(false);if(restore)queueMicrotask(()=>lastTrigger.current?.focus());},[]);
 const openTool=useCallback((id:string,trigger:HTMLElement)=>{lastTrigger.current=trigger;if(compact)setMobileLibrary(false);setRight(true);queueMicrotask(()=>{const panel=toolsPane.current?.querySelector<HTMLElement>(`[data-production-panel="${id}"]`);if(panel){if(panel instanceof HTMLDetailsElement)panel.open=true;panel.scrollIntoView({block:'nearest'});}});},[compact]);
 const registerRail=useCallback(()=>{setRailCount(count=>count+1);return()=>setRailCount(count=>Math.max(0,count-1));},[]);
 const controls=useMemo<ToolControls>(()=>({isOpen:right,open:openTool,close:closeTools,register:registerRail}),[right,openTool,closeTools,registerRail]);
 useEffect(()=>{if(!toolsRevealKey)return;queueMicrotask(()=>{lastTrigger.current=toolDock.current?.querySelector('button')||null;setRight(true);});},[toolsRevealKey]);
 useEffect(()=>{if(!right&&!mobileLibrary)return;const escape=(event:KeyboardEvent)=>{if(event.key!=='Escape')return;event.preventDefault();if(right)closeTools();else{setMobileLibrary(false);queueMicrotask(()=>benchRef.current?.querySelector<HTMLElement>(`[aria-controls="${paneId}-library"]`)?.focus());}};const outside=(event:PointerEvent)=>{const target=event.target as Node;if(right&&!toolsPane.current?.contains(target)&&!toolDock.current?.contains(target))closeTools(false);};document.addEventListener('keydown',escape);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',outside);};},[right,mobileLibrary,closeTools,paneId]);
 const shownLeft=compact?mobileLibrary:left;
 return <div className={"production-host "+styles.host} ref={benchRef}><div className="production-bench" data-compact={compact} data-left={shownLeft} data-right={right}>
 <button data-production-library-toggle="true" type="button" className={button+' '+styles.libraryTrigger} aria-label={(shownLeft?'recolher':'abrir')+' biblioteca '+name} aria-expanded={shownLeft} aria-controls={paneId+'-library'} onClick={()=>{if(compact){setRight(false);setMobileLibrary(value=>!value);}else setLeft(value=>!value);}}><PanelLeft size={17}/><span className="sr-only">biblioteca</span></button>
 <aside id={paneId+'-library'} aria-label={'acervo '+name} className="production-library" hidden={!shownLeft} style={compact?{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}:undefined}>{compact&&<div className={styles.libraryHeading}><span>acervo</span><button type="button" className={button} aria-label={'fechar biblioteca '+name} onClick={()=>{setMobileLibrary(false);queueMicrotask(()=>benchRef.current?.querySelector<HTMLElement>(`[aria-controls="${paneId}-library"]`)?.focus());}}><X size={18}/></button></div>}{applications}{library}<div ref={setLibraryHost}/></aside>
 <div className={styles.navigation} data-production-navigation="true">{navigation}</div><LibraryHost.Provider value={libraryHost}><ToolsHost.Provider value={host}><RailHost.Provider value={railHost}><ToolControlsContext.Provider value={controls}><main id={paneId+'-work'} aria-hidden={compact&&shownLeft||undefined} inert={compact&&shownLeft||undefined} aria-label={'trabalho '+name} className="production-work">{children}</main><div ref={node=>{toolDock.current=node;setRailHost(node);}} className={styles.instrumentDock} data-production-instrument-dock={name}>{railCount===0&&tools&&<button type="button" className={button+' '+styles.fallbackInstrument} aria-label={toolsLabel+' '+name} title={toolsLabel} aria-expanded={right} onClick={event=>right?closeTools():openTool('',event.currentTarget)}><SlidersHorizontal size={19}/><span>{toolsLabel}</span></button>}</div></ToolControlsContext.Provider></RailHost.Provider></ToolsHost.Provider></LibraryHost.Provider>
 <RailHost.Provider value={railHost}><ToolControlsContext.Provider value={controls}><aside id={paneId+'-tools'} ref={toolsPane} aria-label={'ferramentas '+name} className="production-tools" hidden={!right} style={{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}}><div className={styles.toolsHeading}><span>{toolsLabel}</span><button type="button" className={button} aria-label={'fechar instrumentos '+name} onClick={()=>closeTools()}><X size={18}/></button></div>{tools}<div ref={setHost} className="production-tool-content"/></aside></ToolControlsContext.Provider></RailHost.Provider>
 </div></div>;
}

/** Shared tool grammar; data panels stay owned by each editor. */
export function ProductionToolRail({label,items,value,onSelect}:{label:string;items:{id:string;label:string;ariaLabel?:string;icon:React.ComponentType<{size?:number}>}[];value?:string|null;onSelect?:(id:string)=>void}){
 const[active,setActive]=useState(items[0]?.id||''),host=useContext(RailHost),controls=useContext(ToolControlsContext),selected=value===undefined?active:value;
 useEffect(()=>controls?.register(),[controls?.register]);
 const rail=<nav aria-label={label} className="production-tool-rail">{items.map(({id, label:caption,ariaLabel,icon:Icon})=>{const expanded=Boolean(controls?.isOpen&&selected===id);return <button key={id} type="button" className="production-control production-tool-button" style={{backdropFilter:'blur(16px)',WebkitBackdropFilter:'blur(16px)'}} aria-label={ariaLabel||caption} aria-pressed={selected===id} aria-expanded={expanded} onClick={event=>{if(expanded){controls?.close();return;}setActive(id);onSelect?.(id);controls?.open(id,event.currentTarget);}}><Icon size={18}/><span>{caption}</span></button>;})}</nav>;
 return host?createPortal(rail,host):rail;
}
