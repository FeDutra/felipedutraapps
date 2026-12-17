'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { DockBenchId } from '../lib/ambienteDocks';
import type { AmbienteView } from '../lib/ambientes';
import type { PulsoContextNode } from '../types/pulso.types';
import type { MesaArtifact } from './MesaPanel';
import type { RevisionRequest } from '../lib/miniappReview';

const loading = () => <p className="p-6 text-xs opacity-45" role="status">abrindo bancada…</p>;
const Forma = dynamic(() => import('./FormaWorkspace').then(m => m.FormaWorkspace), {ssr:false,loading});
const Ritmo = dynamic(() => import('./RitmoWorkspace').then(m => m.RitmoWorkspace), {ssr:false,loading});
const Eco = dynamic(() => import('./EcoWorkspace').then(m => m.EcoWorkspace), {ssr:false,loading});
const Trama = dynamic(() => import('./TramaWorkspace').then(m => m.TramaWorkspace), {ssr:false,loading});
const Operations = dynamic(() => import('./OperationsWorkspace').then(m => m.OperationsWorkspace), {ssr:false,loading});
const Prumo = dynamic(() => import('./PrumoWorkspace').then(m => m.PrumoWorkspace), {ssr:false,loading});
const SelfCare = dynamic(() => import('./SelfCareWorkspace').then(m=>m.SelfCareWorkspace),{ssr:false,loading});
const Lastro = dynamic(() => import('./finance/LastroWorkspace'), {ssr:false,loading});

/** A second real engine in the same authorized Ambiente, never a nested chat or copy. */
export function CompanionWorkspace({id,node,ambiente,onRegisterLeave,onClose,onExpand,onPrepareRequest,onOpenResult,onReadRequest,onRequestRevision}:{
 id:DockBenchId;node:PulsoContextNode;ambiente:AmbienteView;
 onRegisterLeave:(guard:null|(()=>Promise<boolean>))=>void;
 onClose:()=>void;onExpand:()=>void;onPrepareRequest:(text:string)=>void;
 onOpenResult:(artifact:MesaArtifact)=>void;onReadRequest:(id:string)=>Promise<string>;
 onRequestRevision:(request:RevisionRequest)=>Promise<{id:string;requestId:string}>;
}) {
 const shared={contextId:node.contextId,ambiente,onClose,onRegisterLeave,onPrepareRequest};
 if(id==='cuidado'&&ambiente==='self')return <SelfCare contextId={node.contextId} onClose={onClose} onOpenMesa={onOpenResult}/>;
 if(id==='forma')return <Forma {...shared} expanded onExpand={onExpand} mesaVisible={false} onPrepareCreation={handoff=>onPrepareRequest(handoff.prompt)} onBrowseHome={()=>{}} onOpenResult={onOpenResult} onReadRequest={onReadRequest} onRequestRevision={onRequestRevision}/>;
 if(id==='ritmo')return <Ritmo {...shared} expanded onExpand={onExpand} mesaVisible={false} onOpenResult={onOpenResult}/>;
 if(id==='eco')return <Eco {...shared} expanded onExpand={onExpand}/>;
 if(id==='trama')return <Trama {...shared} expanded onExpand={onExpand} contextLabel={node.label}/>;
 if(id==='vinculo'||id==='vetor')return <Operations {...shared} app={id} areaId={node.areaId} onOpenMesa={onOpenResult}/>;
 if(id==='prumo')return <Prumo {...shared} onOpenMesa={onOpenResult}/>;
 if(id==='lastro'&&(ambiente==='self'||ambiente==='business'))return <Lastro scope={ambiente} onClose={onClose} onPrepareRequest={onPrepareRequest}/>;
 return <p role="status" className="p-6 text-xs opacity-50">esta bancada ainda não oferece abertura ao lado</p>;
}
