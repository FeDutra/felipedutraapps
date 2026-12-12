"use client";
import {useEffect,useMemo,useRef,useState} from 'react';
import {referenceData,snapshotWorkspace,securityScope,type WorkspaceScope,type WorkspaceSurface,type LiveWorkspaceSnapshot} from '@/lib/pulso/presence/LiveWorkspaceContext';
export interface SurfaceDescriptor {id:string;kind:WorkspaceSurface['kind'];app:string;contextId:string;ambiente:string;visible:boolean;selection?:unknown;draft?:string}
type Observation={binding?:Record<string,unknown>;view?:Record<string,unknown>;at:number;scopeKey:string};
/** Events are accepted only for a unique mounted app/context, never inferred by project names. */
export function useLiveWorkspaceContext(scope:WorkspaceScope, descriptors:SurfaceDescriptor[], relations:LiveWorkspaceSnapshot['relations'], freeze:boolean) {
 const [observations,setObservations]=useState<Record<string,Observation>>({});
 const [attention,setAttention]=useState<string|null>(null);
 const [selection,setSelection]=useState<{id:string;text:string;scopeKey:string;targetKey:string;field?:string;value?:string;start?:number;end?:number}|null>(null);
 const scopeKey=securityScope(scope), current=useRef({scopeKey,descriptors});
 current.current={scopeKey,descriptors};
 const retained=useRef<LiveWorkspaceSnapshot|null>(null);
 const sequence=useRef(0);
 const observationsRef=useRef(observations);
 const pendingObservationTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const buildRef=useRef<()=>LiveWorkspaceSnapshot>(()=>snapshotWorkspace(scope,[],null));
 const preserveSelectionUntil=useRef(0);
 const selectionKey=(id:string)=>{const o=observationsRef.current[id];return JSON.stringify([o?.binding?.projectId,o?.binding?.pageId,o?.binding?.revision]);};
 useEffect(()=>{
   observationsRef.current={};setObservations({});setAttention(null);setSelection(null);retained.current=null;
 },[scopeKey]);
 useEffect(()=>{
  const receive=(event:Event)=>{
   const detail=(event as CustomEvent).detail;
   if(!detail||typeof detail.app!=='string'||typeof detail.contextId!=='string')return;
   const matches=current.current.descriptors.filter(s=>s.kind==='bench'&&s.app===detail.app&&s.contextId===detail.contextId);
   if(matches.length!==1)return;
   const id=matches[0].id, type=event.type==='pulso:miniapp-binding'?'binding':'view';
   const safe={...referenceData(detail) as Record<string,unknown>};
   for(const key of ['app','contextId','pageId','projectId','name','revision','dirty','localEdit','draft','tab','selection']) {
    const value=detail[key];
    if(key==='selection')safe[key]=referenceData(value);
    else if(typeof value==='string')safe[key]=value.slice(0,key==='draft'?4000:320);
    else if(typeof value==='boolean'||typeof value==='number')safe[key]=value;
   }
   const previous=observationsRef.current, prior=previous[id];
   if(prior?.scopeKey===current.current.scopeKey&&JSON.stringify(prior[type])===JSON.stringify(safe))return;
   observationsRef.current={...previous,[id]:{...prior,[type]:safe,at:Date.now(),scopeKey:current.current.scopeKey}};
   if(!pendingObservationTimer.current)pendingObservationTimer.current=setTimeout(()=>{pendingObservationTimer.current=null;setObservations(observationsRef.current);},80);

  };
  let timer:ReturnType<typeof setTimeout>|undefined;
  const focus=(event:Event)=>{
    const element=event.target instanceof Element?event.target:null;
    if(!element)return;
    if(element.closest('[data-orb-surface], [data-presence-entry-control]')){preserveSelectionUntil.current=Date.now()+1000;return;}
    const panel=element.closest('[data-modular-panel]')?.getAttribute('data-modular-panel');
    const ctx=element.closest('[data-split-context-id]')?.getAttribute('data-split-context-id')||element.closest('[data-conversation-context]')?.getAttribute('data-conversation-context');
    const match=current.current.descriptors.find(s=>s.id===panel||(s.kind==='chat'&&s.contextId===ctx));
    if(match){setAttention(match.id);setSelection(previous=>previous?.id===match.id?previous:null);}
  };
  const selected=()=>{
   if(timer)clearTimeout(timer);
   timer=setTimeout(()=>{
    const active=document.activeElement;
    if(active instanceof HTMLInputElement||active instanceof HTMLTextAreaElement){
      if(active.matches('input[type="password"],input[type="hidden"]')||active.closest('[data-private],[data-sensitive]')){setSelection(null);return;}
      const panel=active.closest('[data-modular-panel]')?.getAttribute('data-modular-panel');
      const ctx=active.closest('[data-split-context-id]')?.getAttribute('data-split-context-id')||active.closest('[data-conversation-context]')?.getAttribute('data-conversation-context');
      const match=current.current.descriptors.find(s=>s.id===panel||(s.kind==='chat'&&s.contextId===ctx));
      if(match){const start=active.selectionStart||0,end=active.selectionEnd||0;setSelection({id:match.id,text:active.value.slice(start,end).slice(0,1600),scopeKey:current.current.scopeKey,targetKey:selectionKey(match.id),field:active.getAttribute('aria-label')||active.name||'campo',value:active.value.slice(0,1600),start,end});}
      else setSelection(null);
      return;
    }
    const sel=document.getSelection(),anchor=sel?.anchorNode;
    const element=anchor instanceof Element?anchor:anchor?.parentElement;
    if(Date.now()<preserveSelectionUntil.current)return;
    if(!element||element.closest('input[type="password"], [data-private], [data-sensitive]')){setSelection(null);return;}
    const panel=element.closest('[data-modular-panel]')?.getAttribute('data-modular-panel');
    const ctx=element.closest('[data-split-context-id]')?.getAttribute('data-split-context-id')||element.closest('[data-conversation-context]')?.getAttribute('data-conversation-context');
    const match=current.current.descriptors.find(s=>s.id===panel||(s.kind==='chat'&&s.contextId===ctx));
    if(match&&sel&&!sel.isCollapsed)setSelection({id:match.id,text:sel.toString().slice(0,1600),scopeKey:current.current.scopeKey,targetKey:selectionKey(match.id)});
    else setSelection(null);
   },80);
  };
  window.addEventListener('pulso:miniapp-binding',receive);window.addEventListener('pulso:bench-view',receive);
  document.addEventListener('pointerdown',focus,true);document.addEventListener('focusin',focus,true);document.addEventListener('selectionchange',selected);document.addEventListener('select',selected,true);document.addEventListener('focusin',selected,true);
  return()=>{if(timer)clearTimeout(timer);if(pendingObservationTimer.current){clearTimeout(pendingObservationTimer.current);pendingObservationTimer.current=null;}window.removeEventListener('pulso:miniapp-binding',receive);window.removeEventListener('pulso:bench-view',receive);document.removeEventListener('pointerdown',focus,true);document.removeEventListener('focusin',focus,true);document.removeEventListener('selectionchange',selected);document.removeEventListener('select',selected,true);document.removeEventListener('focusin',selected,true);};
 },[scopeKey]);
 const descriptorKey=JSON.stringify(descriptors), relationKey=JSON.stringify(relations);
 const buildSnapshot=()=>{
  // The immersive Orbe hides/unmounts panels. Retain exactly the pre-entry state, not an empty screen.
  if(freeze&&retained.current&&securityScope(retained.current.scope)===scopeKey)return retained.current;
  const surfaces=descriptors.map(d=>{
   const candidate=observationsRef.current[d.id],observation=candidate?.scopeKey===scopeKey?candidate:undefined,binding=observation?.binding,view=observation?.view;
   const validBinding=binding?.app===d.app&&binding?.contextId===d.contextId?binding:undefined;
   const validView=view?.app===d.app&&view?.contextId===d.contextId&&(!binding?.projectId||!view?.projectId||binding.projectId===view.projectId)?view:undefined;
   const projectId=String(validBinding?.projectId||validView?.projectId||'')||undefined;
   const selected=referenceData(validBinding?.selection||validView?.selection||d.selection);
   return {id:d.id,kind:d.kind,app:d.app,contextId:d.contextId,ambiente:d.ambiente,visible:d.visible,
    projectId,objectId:String(validBinding?.pageId||(selected as Record<string,unknown>)?.taskId||(selected as Record<string,unknown>)?.partId||'')||undefined,
    revision:validBinding?.revision===undefined?undefined:String(validBinding.revision),title:String(validBinding?.name||'')||undefined,
    view:String(validView?.tab||'')||undefined,dirty:validBinding?.dirty===true,selection:selection?.scopeKey===scopeKey&&selection.id===d.id&&selection.targetKey===selectionKey(d.id)?{reference:selected,selectedText:selection.text,field:selection.field,value:selection.value,start:selection.start,end:selection.end}:selected,
    draft:typeof validBinding?.draft==='string'?validBinding.draft:d.draft?.slice(0,4000),observedAt:observation?.at||0,
    capabilities:{state:!!(validBinding||validView)||d.kind!=='bench',text:typeof validBinding?.draft==='string'||!!d.draft||!!(selection?.id===d.id&&selection.scopeKey===scopeKey&&selection.targetKey===selectionKey(d.id)),pixels:false,write:false}} satisfies WorkspaceSurface;
  });
  const result=snapshotWorkspace(scope,surfaces,attention,relations,++sequence.current);retained.current=result;return result;
 };
 buildRef.current=buildSnapshot;
 const snapshot=useMemo(buildSnapshot,
 // Serialized inputs avoid resubscribing/refiring on every composer render.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 [scopeKey,descriptorKey,relationKey,observations,attention,selection,freeze]);
 const snapshotRef=useRef(snapshot);snapshotRef.current=snapshot;
 useEffect(()=>{
  // Deliberately opt-in diagnostic projection: identifiers/capabilities only, never selected text or drafts.
  if(new URLSearchParams(window.location.search).get('workspace_diagnostics')!=='1')return;
  const inspect=(options?:{includeText?:boolean})=>options?.includeText?snapshotRef.current:({...snapshotRef.current,surfaces:snapshotRef.current.surfaces.map(({selection,draft,...s})=>({...s,hasObjectSelection:!!selection,hasTextSelection:!!(selection&&typeof selection==='object'&&'selectedText' in selection),draftChars:draft?.length||0}))});
  Object.defineProperty(window,'__PULSO_WORKSPACE__',{configurable:true,value:inspect});
  return()=>{delete (window as unknown as Record<string,unknown>).__PULSO_WORKSPACE__;};
 },[]);
 return {snapshot,readSnapshot:()=>buildRef.current()};
}
