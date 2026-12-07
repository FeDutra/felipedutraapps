'use client';
import React,{useEffect,useRef,useState} from 'react';
import {PrumoEnginesWorkspace} from './PrumoEnginesWorkspace';
import {PrumoRecordsWorkspace} from './PrumoRecordsWorkspace';
import {PrumoToolMenu,type PrumoTool} from './PrumoToolMenu';
type Props=React.ComponentProps<typeof PrumoEnginesWorkspace>&{onRegisterLeave?:(guard:null|(()=>Promise<boolean>))=>void;requestedRecordId?:string;onFocusModeChange?:(active:boolean)=>void};
export function PrumoWorkspace(props:Props){
 const initialTool:PrumoTool=props.requestedCorvo?'fiscal':props.requestedMeetingId?'meetings':'records';
 const [tool,setTool]=useState<PrumoTool>(initialTool);
 useEffect(()=>{props.onFocusModeChange?.(tool==='records');return()=>props.onFocusModeChange?.(false);},[tool,props.onFocusModeChange]);
 const [visited,setVisited]=useState({records:initialTool==='records',engines:initialTool!=='records'});
 const leave=useRef<null|(()=>Promise<boolean>)>(null);
 useEffect(()=>{if(!props.requestedMeetingId&&!props.requestedCorvo)return;let cancelled=false;void(async()=>{if(leave.current&&!await leave.current())return;if(cancelled)return;setVisited(value=>({...value,engines:true}));setTool(props.requestedCorvo?'fiscal':'meetings');})();return()=>{cancelled=true;};},[props.requestedMeetingId,props.requestedCorvo]);
 const register=(guard:null|(()=>Promise<boolean>))=>{leave.current=guard;props.onRegisterLeave?.(guard);};
 async function select(next:PrumoTool){if(next===tool)return true;if(tool==='records'&&leave.current&&!await leave.current())return false;setVisited(value=>({...value,[next==='records'?'records':'engines']:true}));setTool(next);return true;}
 // Editors mount only on first use. Keeping a visited editor mounted retains its
 // local fields and object identity; neither implementation polls in the background.
 const applications=<PrumoToolMenu value={tool} onChange={select}/>;
 return <div className="h-full flex flex-col min-h-0" data-prumo-tools="floating-v2"><div className="flex-1 min-h-0">
  {visited.records&&<div key={'records-'+props.contextId} hidden={tool!=='records'} className="h-full"><PrumoRecordsWorkspace {...props} active={tool==='records'} applicationNavigation={applications} onRegisterLeave={register}/></div>}
  {visited.engines&&<div key={'engines-'+props.contextId} hidden={tool==='records'} className="h-full"><PrumoEnginesWorkspace {...props} applicationNavigation={applications} controlledTab={tool==='records'?undefined:tool} compactNavigation onClose={()=>{void Promise.resolve(leave.current?.()??true).then(ok=>{if(ok)props.onClose();});}}/></div>}
 </div></div>;
}
