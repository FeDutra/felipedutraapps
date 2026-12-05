'use client';
import React,{useEffect,useMemo,useState} from 'react';
import {exactDeliveryArtifact,openExactDelivery,type CorvoExactTarget} from '../lib/exactDelivery';
import {workbenchFetch,workbenchURL} from '../services/workbenchTransport';
import type {MesaArtifact} from './MesaPanel';

export type CorvoObject={schema:string;contextId:string;objectId:string;revision:number;status:string;amountCents:number;currency:string;simulated:true;legalValidity:false;realInvoiceIssued:false;credentialUsed:false;files:{xml?:{url:string;sha256:string};pdf?:{url:string;sha256:string}}};
const action='text-[10px] tracking-[.14em] opacity-60 hover:opacity-100 disabled:opacity-25';

export async function readCorvoObject(target:CorvoExactTarget):Promise<CorvoObject>{
 const query=new URLSearchParams({contextId:target.contextId,objectId:target.objectId,revision:String(target.revision)});
 const response=await workbenchFetch('/api/miniapps/corvo/object?'+query,{cache:'no-store'});
 const data=await response.json() as CorvoObject&{error?:string};
 if(!response.ok)throw Error(data.error||'objeto Corvo indisponível');
 if(data.contextId!==target.contextId||data.objectId!==target.objectId||data.revision!==target.revision)throw Error('a referência Corvo não corresponde ao objeto retornado');
 return data;
}

export function corvoMesaArtifact(value:CorvoObject):MesaArtifact{
 const target:CorvoExactTarget={kind:'corvo',bench:'prumo',contextId:value.contextId,objectId:value.objectId,revision:value.revision};
 return {id:`corvo-${value.objectId}-r${value.revision}`,title:'Corvo · documento sintético',contextId:value.contextId,content:exactDeliveryArtifact(target)};
}

export function CorvoMesa({contextId,objectId,revision}:{contextId:string;objectId:string;revision:number}){
 const target=useMemo<CorvoExactTarget>(()=>({kind:'corvo',bench:'prumo',contextId,objectId,revision}),[contextId,objectId,revision]),key=contextId+':'+objectId+':'+revision;
 const[result,setResult]=useState<{key:string;value:CorvoObject|null;error:string}>({key:'',value:null,error:''});
 useEffect(()=>{let cancelled=false;void readCorvoObject(target).then(data=>{if(!cancelled)setResult({key,value:data,error:''});}).catch(reason=>{if(!cancelled)setResult({key,value:null,error:reason instanceof Error?reason.message:String(reason)});});return()=>{cancelled=true;};},[key,target]);
 const {value,error}=result.key===key?result:{value:null,error:''};
 if(error)return <p role="alert">{error}</p>;if(!value)return <p role="status">abrindo documento Corvo…</p>;
 return <section aria-label="resultado Corvo na MESA" className="space-y-5">
  <p className="text-[10px] tracking-widest opacity-50">CORVO · PRUMO · REVISÃO {value.revision}</p>
  <p className="text-xs text-amber-100/80">SIMULAÇÃO · SEM VALIDADE FISCAL · NENHUMA NOTA REAL EMITIDA</p>
  <p className="text-xs opacity-60">{(value.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · {value.status}</p>
  <div className="flex flex-wrap gap-5">{value.files.pdf&&<a className={action} href={workbenchURL(value.files.pdf.url)} target="_blank" rel="noreferrer">PDF SINTÉTICO ↗</a>}{value.files.xml&&<a className={action} href={workbenchURL(value.files.xml.url)} download>XML SINTÉTICO ↗</a>}<button type="button" className={action} onClick={()=>openExactDelivery(target)}>ABRIR NA PRUMO ↗</button></div>
  <p className="text-[10px] opacity-40">mesmo objeto {value.objectId} · contexto {value.contextId} · leitura autenticada</p>
 </section>;
}
