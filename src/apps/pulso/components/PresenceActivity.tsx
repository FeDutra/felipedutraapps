'use client';
import React from 'react';
import {ChevronUp,ChevronDown} from 'lucide-react';
import {shouldSurfacePresenceResult} from '@/lib/pulso/presence/PresenceResultSurface';
import {collection,onSnapshot,query,where} from 'firebase/firestore';
import {db} from '../../../shared/lib/firebase/client';
import {firestorePaths} from '../services/firestorePaths';
import {projectPresenceActivity,type ActivityRecord} from '../lib/presenceActivity';
import {PulsoMessageContent,parsePulsoDocument} from './chat/PulsoMessageContent';
import type {MesaArtifact} from './MesaPanel';
import {MessageAttachments} from './chat/MessageAttachments';

type Activity=NonNullable<ReturnType<typeof projectPresenceActivity>>;
export const PresenceActivityView=React.memo(function PresenceActivityView({activity,onOpen}:{activity:Activity;onOpen:(item:MesaArtifact)=>void}){
 const [collapsed,setCollapsed]=React.useState(()=>!activity.pending||(typeof window!=='undefined'&&window.matchMedia('(max-width:760px)').matches));
 const [history,setHistory]=React.useState(false);
 const scroll=React.useRef<HTMLDivElement>(null);
 const follow=React.useRef(true);
 React.useEffect(()=>{if(follow.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[activity.comments.length,activity.finalText,history,collapsed]);
 const latest=activity.comments.at(-1);
 return <section data-presence-activity={activity.id} aria-label="acompanhamento da conversa" className="pulso-activity pulso-surface-glass" onClick={e=>e.stopPropagation()}>
  <button className="pulso-activity-toggle" aria-label={collapsed?'expandir acompanhamento':'recolher acompanhamento'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}><span>{activity.name.toLowerCase()} · {activity.pending?'em andamento':activity.failed?'interrompido':activity.finalText?'resposta':'acompanhamento'}</span><span aria-hidden="true">{collapsed?<ChevronUp size={13}/>:<ChevronDown size={13}/>}</span></button>
  {!collapsed&&<><div ref={scroll} onScroll={()=>{const e=scroll.current;if(e)follow.current=e.scrollHeight-e.scrollTop-e.clientHeight<30;}} className="pulso-activity-body">
    {(history?activity.comments:activity.finalText?[]:latest?[latest]:[]).map(c=><div key={c.id} data-activity-comment={c.id}><PulsoMessageContent sender="lotus" text={c.text} contextId={activity.contextId} onOpenMesa={onOpen}/></div>)}
    {activity.finalText&&<PulsoMessageContent sender="lotus" text={activity.finalText} attachments={activity.attachments} contextId={activity.contextId} onOpenMesa={onOpen}/>}
    {!!activity.attachments.length&&<MessageAttachments attachments={activity.attachments}/>}
    {activity.pending&&!latest&&<span className="text-[10px] opacity-50" role="status">aguardando retorno</span>}
  </div><div className="pulso-activity-actions">
    {!!activity.comments.length&&<button onClick={()=>setHistory(v=>!v)}>{history?'somente último retorno':'ver percurso'}</button>}
    {!!activity.finalText&&<button onClick={()=>onOpen(parsePulsoDocument(activity.finalText,activity.contextId).artifact||{id:'result-'+activity.id,title:activity.title,content:activity.finalText,contextId:activity.contextId,kind:'response'})}>expandir na LENTE</button>}
  </div></>}
 </section>;
});

export function PresenceActivity({contextId,sessionKey,visible,onOpen,onArtifact}:{contextId:string;sessionKey?:string;visible:boolean;onOpen:(item:MesaArtifact)=>void;onArtifact:(item:MesaArtifact)=>void}){
 const [records,setRecords]=React.useState<ActivityRecord[]>([]);
 const [error,setError]=React.useState<string|null>(null);
 const [started]=React.useState(Date.now);
 const delivered=React.useRef(new Set<string>());
 const observedPending=React.useRef(new Set<string>());
 React.useEffect(()=>{
  if(!db||!contextId||contextId==='loading')return;
  return onSnapshot(query(collection(db,firestorePaths.requests()),where('contextId','==',contextId),where('requestType','in',['conversation_command','active_message','local_interaction','progress_update'])),snapshot=>{setError(null);setRecords(snapshot.docs.map(d=>({...d.data(),id:d.id})));},()=>setError(contextId));
 },[contextId]);
 const activity=React.useMemo(()=>projectPresenceActivity(records,contextId,sessionKey),[records,contextId,sessionKey]);
 React.useEffect(()=>{
  if(activity?.pending)observedPending.current.add(activity.id);
  if(!activity?.finalText||(activity.createdAt<started&&!observedPending.current.has(activity.id))||delivered.current.has(activity.id))return;
  const document=parsePulsoDocument(activity.finalText,contextId).artifact;
  if(!document&&!shouldSurfacePresenceResult(activity.finalText))return;
  const artifact=document||{id:'result-'+activity.id,title:activity.title,content:activity.finalText,contextId,kind:'response' as const};
  delivered.current.add(activity.id);onArtifact(artifact);
 },[activity,contextId,onArtifact,started]);
 if(!visible)return null;
 if(error===contextId)return <p role="status" className="text-[10px]">acompanhamento indisponível · conversa preservada</p>;
 return activity?<PresenceActivityView key={contextId+activity.id} activity={activity} onOpen={onOpen}/>:null;
}
