import {workbenchFetch} from '../services/workbenchTransport';
import {getClientProfile} from './clientProfiles';
import {authService} from '@/shared/services/authService';
export type SelfEngineId='beaver'|'ryot'|'wger';
export type SelfEngineObject={id:string;engine:SelfEngineId;sourceId:string;title:string;notes:string;progress:number;total:number|null;unit:string;demo:boolean;revision:number;updatedAt:string;pageCount?:number|null;workoutDays?:SelfWorkoutDay[];workoutLogs?:SelfWorkoutLog[];startDate?:string;endDate?:string;history?:{date?:string;done?:boolean;notes?:string}[]};
export type SelfWorkoutExercise={id?:string;exerciseId:number;name:string;sets:number;reps:number;weight:number;restSeconds?:number};
export type SelfWorkoutDay={id?:string;name:string;description?:string;rest?:boolean;exercises:SelfWorkoutExercise[]};
export type SelfWorkoutLog={id?:string;date?:string;exerciseId?:number;reps?:number;weight?:number};
export type SelfEngineBook={schema:'pulso.self-engine.v1';engine:SelfEngineId;contextId:string;owner:string;profileId:string;objects:SelfEngineObject[]};
export type SelfCareKind='water'|'habit'|'cartography';
export type SelfCareObject={id:string;kind:SelfCareKind;title:string;revision:number;demo:boolean;createdAt:string;updatedAt:string;amountMl?:number;occurredAt?:string;checkins?:{date:string;status:'done'|'skipped'}[];category?:'declared'|'state'|'instrument'|'symbolic';confirmation?:'confirmed'|'unconfirmed'|'contested';body?:string;source?:string;effectiveAt?:string};
export type SelfCareBook={schema:'pulso.self-care.v1';owner:string;profileId:string;contextId:string;revision:number;objects:SelfCareObject[]};
export type SelfCareTarget={kind:'self-care';bench:'cuidado';contextId:string;objectId:string;revision:number;engine?:SelfEngineId};
export async function selfCareRequest<T>(input:Record<string,unknown>):Promise<T>{
 const profile=getClientProfile().id;if(profile!=='fe')throw Error('cuidado pessoal não disponível para este perfil');
 const user=await authService.ensurePulsoAuthReady();if(getClientProfile().id!==profile)throw Error('o perfil mudou · pedido não enviado');
 const readOnly=['read','get','health','history','receipt','export','catalog'].includes(String(input.action));
 let response:Response|null=null,result:any;
 for(let attempt=0;attempt<(input.engine&&readOnly?2:1);attempt++){
  if(authService.getCurrentUser()?.uid!==user.uid||getClientProfile().id!==profile)throw Error('a conta ou o perfil mudou · pedido preservado');
  try{response=await workbenchFetch(input.engine?'/api/pulso/self-engines':'/api/pulso/self-care',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(input.engine&&!readOnly?60000:20000)});result=await response.json();}
  catch(e){if(input.engine&&readOnly&&attempt===0){await new Promise(resolve=>setTimeout(resolve,300));continue;}throw e;}
  if(input.engine&&readOnly&&attempt===0&&(response.status>=500||result.error==='não foi possível operar o cuidado pessoal')){await new Promise(resolve=>setTimeout(resolve,300));continue;}
  break;
 }
 if(!response)throw Error('a fonte não respondeu · pedido preservado');
 if(authService.getCurrentUser()?.uid!==user.uid||getClientProfile().id!==profile)throw Error('a conta ou o perfil mudou · resultado preservado na fonte');
 if(!response.ok)throw Object.assign(Error(result.error||'cuidado indisponível'),{status:response.status});return result;
}
export const SELF_CARE_DELIVERY_PATTERN=/<pulso-care\s+context-id="([A-Za-z0-9_.:-]{1,160})"\s+object-id="([A-Za-z0-9_.:-]{1,160})"\s+revision="([0-9]+)"(?:\s+engine="(beaver|ryot|wger)")?\s*\/>/g;
export function selfCareTargets(text:string):SelfCareTarget[]{return [...text.matchAll(SELF_CARE_DELIVERY_PATTERN)].map(x=>({kind:'self-care',bench:'cuidado',contextId:x[1],objectId:x[2],revision:Number(x[3]),...(x[4]?{engine:x[4] as SelfEngineId}:{})})).filter(x=>Number.isSafeInteger(x.revision)&&x.revision>0) as SelfCareTarget[];}
export {selfCareDay} from './selfCareDates';
