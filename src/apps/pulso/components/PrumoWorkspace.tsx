import React,{useEffect,useRef,useState} from 'react';
import {PrumoEnginesWorkspace} from './PrumoEnginesWorkspace';
import {PrumoRecordsWorkspace} from './PrumoRecordsWorkspace';
type Props=React.ComponentProps<typeof PrumoEnginesWorkspace>&{onRegisterLeave?:(guard:null|(()=>Promise<boolean>))=>void};
export function PrumoWorkspace(props:Props){
 const [mode,setMode]=useState(props.requestedMeetingId||props.requestedCorvo?'engines':'records');
 const leave=useRef<null|(()=>Promise<boolean>)>(null);
 useEffect(()=>{if(props.requestedMeetingId||props.requestedCorvo)setMode('engines');},[props.requestedMeetingId,props.requestedCorvo]);
 const register=(guard:null|(()=>Promise<boolean>))=>{leave.current=guard;props.onRegisterLeave?.(guard);};
 return <div className="h-full flex flex-col min-h-0"><nav aria-label="aplicativos PRUMO" className="flex gap-6 px-6 py-3 text-[10px] tracking-widest"><button aria-pressed={mode==='records'} onClick={()=>setMode('records')}>DOCUMENTOS</button><button aria-pressed={mode==='engines'} onClick={async()=>{if(leave.current&&!await leave.current())return;setMode('engines');}}>FISCAL / REUNIÕES</button></nav><div className="flex-1 min-h-0">{mode==='records'?<PrumoRecordsWorkspace {...props} onRegisterLeave={register}/>:<PrumoEnginesWorkspace {...props}/>}</div></div>;
}
