import type{BenchData,BenchDraft}from'./benchDrafts';
import type{TramaItem}from'./trama';

export function resolveTramaExactObject(items:TramaItem[],sourceId:string){
 const item=items.find(value=>value.id===sourceId);
 if(!item)throw Error('pauta TRAMA não localizada neste contexto');
 return{bench:'trama' as const,id:item.id,revision:String(item.revision),title:item.title||'pauta sem título',subtitle:[item.campaign,item.channel,item.status].filter(Boolean).join(' · '),body:item.text,raw:item};
}

export function resolveOperationsExactObject(bench:'vinculo'|'vetor',data:BenchData,sourceId:string){
 const item=data.drafts.find((value:BenchDraft)=>value.id===sourceId);
 if(!item)throw Error(`objeto ${bench.toUpperCase()} não localizado neste contexto e Ambiente`);
 return{bench,id:item.id,revision:String(data.revision||1),title:item.name||'registro sem nome',subtitle:[item.channel,item.stage,item.date].filter(Boolean).join(' · '),body:item.body,raw:item};
}
