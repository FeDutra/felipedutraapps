'use client';
import {ContextProjectLinks} from './ContextProjectLinks';
import {VerboDocumentDelivery} from './VerboDocumentDelivery';
import {AgentGlyph} from './AgentGlyph';
import React from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {ArrowUpRight,ChevronDown,ChevronUp,FileText,GripVertical,ListX,X} from 'lucide-react';
import type {MesaArtifact} from './MesaPanel';
import {presenceResult,deliveryDestinationError,type PresenceDestination} from '../lib/presenceResult';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
import {DOCK_BENCHES} from '../lib/ambienteDocks';

/** Presentation only. Recollect/dismiss never mutate the document or request. */
export function PresenceCanvas({items,onOpen,onNavigate,onDismiss,onClear}:{items:MesaArtifact[];onOpen:(item:MesaArtifact)=>void;onNavigate:(target:PresenceDestination)=>void;onDismiss:(id:string)=>void;onClear:()=>void}){
 const reduce=useReducedMotion();
 const [collapsed,setCollapsed]=React.useState<Set<string>>(()=>new Set());
 return <section aria-label="conteúdos da Presença" data-presence-canvas onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()} className="pulso-presence-canvas">
  <div className="pulso-presence-items">
   <AnimatePresence initial={false}>
    {items.map(item=>{
     const result=presenceResult(item.content,item.kind!=='response');
     const closed=collapsed.has(item.id);
     const title=result.kind==='link'?result.links[0]?.label:result.kind==='navigation'?result.destinations[0]?.label:item.title;
     return <motion.article key={item.id} data-presence-item={item.id} data-result-kind={result.kind} initial={{opacity:0,scale:reduce?1:0.985,filter:reduce?'none':'blur(5px)'}} animate={{opacity:1,scale:1,filter:'blur(0px)'}} exit={{opacity:0,scale:reduce?1:0.985,filter:reduce?'none':'blur(5px)'}} transition={{duration:reduce?0:0.52,ease:[0.22,0.61,0.36,1]}} className="pulso-presence-item">
      <div className="pulso-presence-result-row">
       <motion.span drag="x" dragSnapToOrigin dragElastic={0.25} dragConstraints={{left:0,right:0}} onDragEnd={(_,info)=>{if(Math.abs(info.offset.x)>90)onDismiss(item.id);}} aria-label={'arrastar para dispensar '+title} className="pulso-presence-handle"><GripVertical size={12}/></motion.span>
       <div className="pulso-presence-result-content">
        {result.kind==='document'?<button className="pulso-presence-target" type="button" onClick={()=>onOpen(item)} aria-label={'abrir na LENTE · '+item.title}><FileText size={14}/><span>{item.title}</span><ArrowUpRight size={12}/></button>:
         result.kind==='navigation'?result.destinations.map((target,index)=>target.type==='bench'&&target.verboDocument?<VerboDocumentDelivery key={index} route={target.verboDocument} label={target.label}/>:deliveryDestinationError(target)?<span key={index} role="status">{target.label} · {deliveryDestinationError(target)}</span>:target.type==='project'&&item.contextId?<ContextProjectLinks key={index} contextId={item.contextId} projectIds={[]} targets={[target]} onRequestEdit={text=>window.dispatchEvent(new CustomEvent('pulso:request-context-edit',{detail:{contextId:item.contextId,text}}))}/>:<button key={index} className="pulso-presence-target" type="button" aria-label={'abrir '+target.label} onClick={()=>onNavigate(target)}><span aria-hidden="true">{target.type==='bench'?<AgentGlyph glyph={AGENT_IDENTITIES[DOCK_BENCHES[target.bench].agent].glyph}/>:'⊞'}</span><span>{target.label}</span><ArrowUpRight size={12}/></button>):
         result.kind==='link'?result.links.map(link=><a key={link.url} data-presence-direct="true" className="pulso-presence-target" href={link.url} target="_blank" rel="noopener noreferrer"><span>{link.label}</span><ArrowUpRight size={12}/></a>):<span>{item.content}</span>}
        {result.kind==='navigation'&&result.links.map(link=><a key={link.url} data-presence-direct="true" className="pulso-presence-target" href={link.url} target="_blank" rel="noopener noreferrer"><span>{link.label}</span><ArrowUpRight size={12}/></a>)}
        <AnimatePresence initial={false}>
         {result.kind==='document'&&!closed&&<motion.p key="summary" className="pulso-presence-summary" initial={{opacity:0,height:0,filter:reduce?'none':'blur(4px)'}} animate={{opacity:1,height:'auto',filter:'blur(0px)'}} exit={{opacity:0,height:0,filter:reduce?'none':'blur(4px)'}} transition={{duration:reduce?0:0.4}}>{result.summary}</motion.p>}
        </AnimatePresence>
       </div>
       {result.kind==='document'&&<button type="button" className="pulso-presence-icon" title={closed?'expandir':'recolher'} aria-label={(closed?'expandir':'recolher')+' · '+title} aria-expanded={!closed} onClick={()=>setCollapsed(previous=>{const next=new Set(previous);if(next.has(item.id))next.delete(item.id);else next.add(item.id);return next;})}>{closed?<ChevronDown size={14}/>:<ChevronUp size={14}/>}</button>}
       <button type="button" className="pulso-presence-icon" aria-label={'dispensar · '+title} title="dispensar" onClick={()=>onDismiss(item.id)}><X size={12}/></button>
      </div>
     </motion.article>;
    })}
   </AnimatePresence>
  </div>
  {items.length>1&&<button type="button" onClick={onClear} className="pulso-presence-clear pulso-presence-icon" title="limpar tela" aria-label="limpar tela"><ListX size={15}/></button>}
 </section>;
}
