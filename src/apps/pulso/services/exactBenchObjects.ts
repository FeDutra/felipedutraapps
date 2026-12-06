'use client';
import {authService} from '@/shared/services/authService';
import {benchDataKey,readBenchData,type BenchDraft} from '../lib/benchDrafts';
import type {AmbienteView} from '../lib/ambientes';
import type {TramaItem} from '../lib/trama';
import {resolveOperationsExactObject,resolveTramaExactObject} from '../lib/exactBenchObjectDomain';
import {tramaApi} from './trama';

export type ExactBenchObject=
 | {bench:'trama';id:string;revision:string;title:string;subtitle:string;body:string;raw:TramaItem}
 | {bench:'vinculo'|'vetor';id:string;revision:string;title:string;subtitle:string;body:string;raw:BenchDraft};

export async function readExactBenchObject(bench:'trama'|'vinculo'|'vetor',sourceId:string,contextId:string,ambiente:AmbienteView):Promise<ExactBenchObject>{
 if(!sourceId||!contextId)throw Error('destino exato incompleto');
 if(bench==='trama'){
  const result=await tramaApi(contextId,'work',{action:'read'});
  return resolveTramaExactObject(result.board.items as TramaItem[],sourceId);
 }
 const user=await authService.ensurePulsoAuthReady(),key=benchDataKey(user.uid,contextId,ambiente,bench),data=readBenchData(localStorage.getItem(key),bench);
 return resolveOperationsExactObject(bench,data,sourceId);
}
