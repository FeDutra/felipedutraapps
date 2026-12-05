'use client';
import React,{useEffect,useState} from 'react';
import {chatbotxRequest,type ChatbotxFlow,type ChatbotxTarget} from '../lib/chatbotx';
import {exactDeliveryArtifact,openExactDelivery,type ChatbotxExactTarget} from '../lib/exactDelivery';
import {ChatbotxWorkspace} from './ChatbotxWorkspace';
import type {MesaArtifact} from './MesaPanel';
export function ChatbotxMesa({target}:{target:ChatbotxExactTarget}){return <section><button type="button" className="app-secondary" onClick={()=>openExactDelivery(target)}>ABRIR NO VÍNCULO ↗</button><ChatbotxWorkspace compact contextId={target.contextId} target={{contextId:target.contextId,flowId:target.objectId,revision:target.revision}}/></section>;}
export function ChatbotxDelivery({target,onOpenMesa}:{target:ChatbotxTarget;onOpenMesa:(artifact:MesaArtifact)=>void}){
 const [value,setValue]=useState<ChatbotxFlow|null>(null),[error,setError]=useState('');
 useEffect(()=>{let cancelled=false;void chatbotxRequest<ChatbotxFlow>({action:'get',contextId:target.contextId,flowId:target.flowId}).then(f=>{if(!cancelled){setValue(f);setError('');}}).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'fluxo indisponível');});return()=>{cancelled=true;};},[target.contextId,target.flowId]);
 if(error)return <p role="alert" className="text-xs opacity-70">{error}</p>;if(!value)return <p className="app-caption">localizando fluxo de conversa…</p>;
 const exact:ChatbotxExactTarget={kind:'chatbotx',bench:'vinculo',contextId:target.contextId,objectId:target.flowId,revision:target.revision||value.revision};
 return <section className="space-y-2" data-chatbotx-delivery={value.id}><p className="text-sm">{value.name}</p><div className="flex flex-wrap gap-6"><button type="button" className="app-secondary" onClick={()=>onOpenMesa({id:'chatbotx-'+value.id+'-'+exact.revision,title:value.name,contextId:value.contextId,content:exactDeliveryArtifact(exact)})}>VER NA MESA</button><button type="button" className="app-secondary" onClick={()=>openExactDelivery(exact)}>ABRIR NO VÍNCULO ↗</button></div></section>;
}
