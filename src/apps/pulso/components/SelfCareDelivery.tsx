'use client';
import React,{useEffect,useState} from 'react';
import {selfCareRequest,type SelfCareObject,type SelfCareTarget} from '../lib/selfCare';
import {exactDeliveryArtifact,openExactDelivery} from '../lib/exactDelivery';
import type {MesaArtifact} from './MesaPanel';
import {SelfCareWorkspace} from './SelfCareWorkspace';
export function SelfCareMesa({target}:{target:SelfCareTarget}){return <SelfCareWorkspace compact contextId={target.contextId} target={target}/>;}
export function SelfCareDelivery({target,onOpenMesa}:{target:SelfCareTarget;onOpenMesa:(artifact:MesaArtifact)=>void}){
 const[object,setObject]=useState<SelfCareObject|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setError('');setObject(null);void selfCareRequest<SelfCareObject>({action:'get',contextId:target.contextId,objectId:target.objectId,revision:target.revision,...(target.engine?{engine:target.engine}:{})}).then(value=>{if(active)setObject(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[target.contextId,target.objectId,target.revision,target.engine]);
 if(error)return <p role="alert">{error}</p>;if(!object)return <p role="status" className="text-xs opacity-60">localizando registro pessoal…</p>;
 return <section data-self-care-delivery={object.id} className="space-y-2"><p className="text-sm">{object.title}{object.demo?' · demonstração':''}</p><div className="flex flex-wrap gap-6 text-xs"><button type="button" className="min-h-11" onClick={()=>onOpenMesa({id:'care-'+object.id+'-'+object.revision,title:object.title,contextId:target.contextId,content:exactDeliveryArtifact(target)})}>ver na MESA</button><button type="button" className="min-h-11" onClick={()=>openExactDelivery(target)}>abrir na bancada ↗</button></div></section>;
}
