'use client';
import React,{createContext,useContext,useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Settings,X,ArrowRight} from 'lucide-react';
import {authService} from '../../../shared/services/authService';
import {PersonalConnections} from './PersonalConnections';
import {StudioConnections} from './StudioConnections';
import {connectionsForBench,connectionBench,connectionRequest,type ConnectionBench,type BenchConnection} from '../lib/benchConnections';
import styles from './BenchConnections.module.css';
import {getClientProfile} from '../lib/clientProfiles';

type Scope={contextId:string;ambiente:string;bench?:string|null;onPrepareRequest:(text:string)=>void|Promise<void>};
type Controls={open:(bench:ConnectionBench,trigger:HTMLElement)=>void;active:ConnectionBench|null;allowed:(bench:ConnectionBench)=>boolean};
const ConnectionsContext=createContext<Controls|null>(null);

/** One panel for the active workspace; all requests use its existing composer. */
export function BenchConnectionsProvider({contextId,ambiente,bench,onPrepareRequest,children}:Scope&{children:React.ReactNode}){
 const profileId=getClientProfile().id;
 const [active,setActive]=useState<ConnectionBench|null>(null),[selected,setSelected]=useState(''),[error,setError]=useState(''),[preparing,setPreparing]=useState(false),[formOwner,setFormOwner]=useState('');
 const panel=useRef<HTMLElement>(null),trigger=useRef<HTMLElement|null>(null),epoch=useRef(0),id=useId();
 const allowed=(target:ConnectionBench)=>!!contextId&&(!bench||connectionBench(bench)===target);
 const close=(restore=true)=>{epoch.current++;setActive(null);setFormOwner('');setPreparing(false);if(restore&&trigger.current?.isConnected)trigger.current.focus();};
 useEffect(()=>{epoch.current++;setActive(null);setSelected('');setFormOwner('');setError('');setPreparing(false);},[contextId,ambiente,bench,profileId]);
 useEffect(()=>{if(!active)return;panel.current?.focus();const outside=(event:PointerEvent)=>{if(!panel.current?.contains(event.target as Node)&&!trigger.current?.contains(event.target as Node))close(false);};const escape=(event:KeyboardEvent)=>{if(event.key==='Tab'){const items=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,textarea,[tabindex="0"]')||[]);const first=items[0],last=items[items.length-1];if(event.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[active]);
 useEffect(()=>{let owner=authService.getCurrentUser()?.uid;return authService.onAuthStateChange(user=>{if(owner&&user?.uid!==owner)close(false);owner=user?.uid;});},[]);
 const entries=active?connectionsForBench(active,profileId):[];
 const entry=entries.find(item=>item.id===selected)||entries[0];
 const open=(target:ConnectionBench,element:HTMLElement)=>{if(!allowed(target))return;epoch.current++;trigger.current=element;setPreparing(false);setError('');setSelected(connectionsForBench(target,profileId)[0].id);setFormOwner('');setActive(current=>current===target?null:target);};
 async function prepare(item:BenchConnection){if(!active||!allowed(active)||preparing)return;const version=epoch.current;setPreparing(true);setError('');try{await onPrepareRequest(connectionRequest(active,item,contextId,ambiente,profileId));if(version===epoch.current)close(false);}catch(reason){if(version===epoch.current)setError(reason instanceof Error?reason.message:'não foi possível preparar o pedido');}finally{if(version===epoch.current)setPreparing(false);}}
 async function configure(){const version=epoch.current;try{const user=await authService.ensurePulsoAuthReady();if(version===epoch.current)setFormOwner(user.uid);}catch{if(version===epoch.current)setError('não foi possível confirmar a conta deste contexto');}}
 return <ConnectionsContext.Provider value={{open,active,allowed}}>{children}{active&&entry&&typeof document!=='undefined'&&createPortal(<section ref={panel} id={id} role="dialog" aria-modal="true" aria-label={'conexões '+active.toUpperCase()} tabIndex={-1} className={styles.panel} data-bench-connections={active} data-connection-context={contextId} style={{backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)'}}>
  <header className={styles.heading}><h3>conexões · {active.toUpperCase()}</h3><button type="button" aria-label="fechar conexões" onClick={()=>close()}><X size={18}/></button></header>
  {profileId==='nati'&&<PersonalConnections/>}
  <nav aria-label="serviços da bancada" className={styles.services}>{entries.map(item=><button type="button" key={item.id} aria-pressed={entry.id===item.id} onClick={()=>{setSelected(item.id);setFormOwner('');setError('');}}>{item.name}</button>)}</nav>
  <div className={styles.details}><h4>{entry.name}</h4><p>{entry.purpose}</p><p className={styles.state}>{entry.status||'estado deste contexto · a verificar'}</p>{entry.operationalRoute&&<p>{entry.operationalRoute.siteName} · NEXO MENA</p>}{entry.limitations?.map(limit=><p key={limit}>{limit}</p>)}<p>{entry.requires}</p><button type="button" className={styles.request} disabled={preparing} onClick={()=>void prepare(entry)}>{preparing?'preparando…':entry.operationalRoute?'preparar pedido à NEXO':'solicitar verificação / conexão'}<ArrowRight size={16}/></button><small>prepara o pedido na conversa, sem enviar</small>
   {entry.form==='studio'&&<button type="button" onClick={()=>formOwner?setFormOwner(''):void configure()}>{formOwner?'recolher cadastro':'abrir cadastro de provedores'}</button>}
   {formOwner&&entry.form==='studio'&&<StudioConnections key={formOwner+':'+contextId} scope={{ownerId:formOwner,contextId}}/>}
   {error&&<p role="alert">{error}</p>}
  </div>
 </section>,document.body)}</ConnectionsContext.Provider>;
}
export function BenchConnectionsButton({bench,className='',compact=true}:{bench:string;className?:string;compact?:boolean}){
 const controls=useContext(ConnectionsContext),target=connectionBench(bench);
 if(!controls||!target||!controls.allowed(target))return null;
 return <button type="button" className={styles.trigger+' '+className} aria-label={'conexões '+target.toUpperCase()} title="configurações da bancada" aria-haspopup="dialog" aria-expanded={controls.active===target} onClick={event=>controls.open(target,event.currentTarget)}><Settings size={17} strokeWidth={1.4}/>{!compact&&<span>conexões</span>}</button>;
}
