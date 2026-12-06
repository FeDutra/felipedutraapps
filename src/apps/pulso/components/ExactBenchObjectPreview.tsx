'use client';
import React,{useEffect,useState}from'react';
import type{AmbienteView}from'../lib/ambientes';
import{readExactBenchObject,type ExactBenchObject}from'../services/exactBenchObjects';

export function ExactBenchObjectPreview({bench,sourceId,contextId,ambiente}:{bench:'trama'|'vinculo'|'vetor';sourceId:string;contextId:string;ambiente:AmbienteView}){
 const[data,setData]=useState<ExactBenchObject|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setData(null);setError('');void readExactBenchObject(bench,sourceId,contextId,ambiente).then(value=>{if(live)setData(value);}).catch(reason=>{if(live)setError(reason instanceof Error?reason.message:String(reason));});return()=>{live=false;};},[bench,sourceId,contextId,ambiente]);
 if(error)return <p role="alert" className="p-6 text-xs">objeto indisponível · {error}</p>;
 if(!data)return <p role="status" className="p-6 text-xs">localizando objeto canônico…</p>;
 return <section data-exact-bench-object={data.id} className="h-full overflow-auto p-6 text-xs leading-7">
  <header className="border-b border-white/10 pb-5"><p className="opacity-50">{data.bench.toUpperCase()} · revisão {data.revision}</p><h3 className="text-lg font-light">{data.title}</h3><p className="opacity-50">{data.subtitle||'sem classificação adicional'}</p><button onClick={()=>window.dispatchEvent(new CustomEvent('pulso:presence-destination',{detail:{type:'bench',bench:data.bench,sourceId:data.id,label:data.title,contextId}}))}>abrir na bancada ↗</button></header>
  <p className="whitespace-pre-wrap py-5">{data.body||'sem conteúdo textual'}</p>
  <footer className="opacity-45">ID {data.id} · leitura da fonte vigente; nenhuma cópia foi criada.</footer>
 </section>;
}
