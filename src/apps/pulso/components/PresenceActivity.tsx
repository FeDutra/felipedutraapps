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
 return <section data-presence-activity={activity.id} aria-label="acompanhamento da conversa" className="pulso-surface-glass" onClick={e=>e.stopPropagation()}>
  <button className="pulso-activity-toggle" aria-label={collapsed?'expandir acompanhamento':'recolher acompanhamento'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}><span>{activity.name.toLowerCase()} · {activity.state}</span><span aria-hidden="true">{collapsed?<ChevronUp size={13}/>:<ChevronDown size={13}/>}</span></button>
  {!collapsed&&<><p className="text-[10px] opacity-60 px-3">{activity.title}</p><div ref={scroll} onScroll={()=>{const e=scroll.current;if(e)follow.current=e.scrollHeight-e.scrollTop-e.clientHeight<30;}} className="pulso-activity-body">
    {(history?activity.comments:activity.finalText?[]:latest?[latest]:[]).map(c=><div key={c.id} data-activity-comment={c.id}><PulsoMessageContent sender="lotus" text={c.text} contextId={activity.contextId} onOpenMesa={onOpen}/></div>)}
    {activity.finalText&&<PulsoMessageContent sender="lotus" text={activity.finalText} attachments={activity.attachments} contextId={activity.contextId} onOpenMesa={onOpen}/>}
    {!!activity.attachments.length&&<MessageAttachments attachments={activity.attachments}/>}
    {activity.pending&&!latest&&<span className="text-[10px] opacity-50" role="status">aguardando retorno</span>}
    {activity.taskTarget&&<PulsoMessageContent sender="lotus" text={`<pulso-eixo project-id="${activity.taskTarget.projectId}" task-id="${activity.taskTarget.taskId}" />`} contextId={activity.contextId} onOpenMesa={onOpen}/>}
  </div><div className="pulso-activity-actions">
    {!!activity.comments.length&&<button onClick={()=>setHistory(v=>!v)}>{history?'somente último retorno':'ver percurso'}</button>}
    {!!activity.finalText&&<button onClick={()=>onOpen(parsePulsoDocument(activity.finalText,activity.contextId).artifact||{id:'result-'+activity.id,title:activity.title,content:activity.finalText,contextId:activity.contextId,kind:'response'})}>expandir na LENTE</button>}
  </div></>}
 </section>;
});

export function PresenceActivity({contextId,sessionKey,workspaceScope,visible,onOpen,onArtifact}:{contextId:string;sessionKey?:string;workspaceScope?:string;visible:boolean;onOpen:(item:MesaArtifact)=>void;onArtifact:(item:MesaArtifact)=>void}){
 const [source,setSource]=React.useState<{scope:string;rows:ActivityRecord[]}>({scope:'',rows:[]});
 const [details,setDetails]=React.useState<{contextId:string;rows:ActivityRecord[]}>({contextId:'',rows:[]});
 const [selection,setSelection]=React.useState<{scope:string;id:string}>({scope:'',id:''});
 const [error,setError]=React.useState<string|null>(null);
 const [started]=React.useState(Date.now);
 const delivered=React.useRef(new Set<string>());
 const observedPending=React.useRef(new Set<string>());
 const scope=workspaceScope||contextId;
 // The request remains canonical in its original conversation. A workspace index
 // makes it discoverable after navigation; it does not dispatch, copy or migrate it.
 React.useEffect(()=>{
  if(!db||!scope||scope==='loading')return;
  return onSnapshot(query(collection(db,firestorePaths.requests()),where(workspaceScope?'workspaceScope':'contextId','==',scope)),snapshot=>{setError(null);setSource({scope,rows:snapshot.docs.map(d=>({...d.data(),id:d.id}))});},()=>setError(scope));
 },[contextId,workspaceScope,scope]);
 const requests=React.useMemo(()=>source.scope===scope?source.rows.filter(r=>!r.archived&&['conversation_command','local_interaction'].includes(r.requestType||'')).map(r=>projectPresenceActivity(source.rows,String(r.contextId||contextId),sessionKey,r.id)).filter((r):r is Activity=>!!r).filter((r,i,a)=>a.findIndex(x=>x.id===r.id)===i).sort((a,b)=>b.createdAt-a.createdAt):[],[source,scope,contextId,sessionKey]);
 const chosen=requests.find(r=>selection.scope===scope&&r.id===selection.id)||requests[0];
 const activityContext=chosen?.contextId||contextId;
 React.useEffect(()=>{
  if(!db||!visible||!chosen||!activityContext)return;
  return onSnapshot(query(collection(db,firestorePaths.requests()),where('meta.originRequestId','==',chosen.id)),snapshot=>setDetails({contextId:activityContext,rows:snapshot.docs.map(d=>({...d.data(),id:d.id}))}),()=>setError(scope));
 },[visible,activityContext,chosen?.id,scope]);
 const activity=React.useMemo(()=>chosen?projectPresenceActivity(details.contextId===activityContext?[...new Map([...details.rows,...source.rows].map(r=>[r.id,r])).values()]:source.rows,activityContext,sessionKey,chosen.id):!workspaceScope&&source.scope===scope?projectPresenceActivity(source.rows,contextId,sessionKey):null,[source,details,chosen?.id,activityContext,sessionKey,workspaceScope,scope,contextId]);
 React.useEffect(()=>{
  if(activity?.pending)observedPending.current.add(activity.id);
  if(!visible||!activity?.finalText||(activity.createdAt<started&&!observedPending.current.has(activity.id))||delivered.current.has(activity.id))return;
  const document=parsePulsoDocument(activity.finalText,activity.contextId).artifact;
  if(!document&&!shouldSurfacePresenceResult(activity.finalText))return;
  const artifact=document||{id:'result-'+activity.id,title:activity.title,content:activity.finalText,contextId:activity.contextId,kind:'response' as const};
  delivered.current.add(activity.id);onArtifact(artifact);
 },[activity,visible,onArtifact,started]);
 if(!visible)return null;
 if(error===scope)return <p role="status" className="text-[10px]">acompanhamento indisponível · pedidos preservados</p>;
 return <div className="pulso-activity" data-workspace-activity={workspaceScope||undefined}>
  {requests.length>1&&<select aria-label="pedidos desta bancada" className="w-full bg-transparent text-[10px] px-3 py-2" value={chosen?.id||''} onChange={e=>setSelection({scope,id:e.target.value})}>{requests.map(r=><option key={r.id} value={r.id}>{r.state} · {r.title}</option>)}</select>}
  {activity?<PresenceActivityView key={scope+activity.id} activity={activity} onOpen={onOpen}/>:workspaceScope?<p className="text-[10px] opacity-50 px-3">nenhum pedido nesta bancada</p>:null}
 </div>;
}
