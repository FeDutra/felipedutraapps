import {workbenchFetch} from '../services/workbenchTransport';
import {getClientProfile} from './clientProfiles';
import {authService} from '@/shared/services/authService';
export type SelfCareKind='water'|'habit'|'cartography';
export type SelfCareObject={id:string;kind:SelfCareKind;title:string;revision:number;demo:boolean;createdAt:string;updatedAt:string;amountMl?:number;occurredAt?:string;checkins?:{date:string;status:'done'|'skipped'}[];category?:'declared'|'state'|'instrument'|'symbolic';confirmation?:'confirmed'|'unconfirmed'|'contested';body?:string;source?:string;effectiveAt?:string};
export type SelfCareBook={schema:'pulso.self-care.v1';owner:string;profileId:string;contextId:string;revision:number;objects:SelfCareObject[]};
export type SelfCareTarget={kind:'self-care';bench:'cuidado';contextId:string;objectId:string;revision:number};
export async function selfCareRequest<T>(input:Record<string,unknown>):Promise<T>{
 const profile=getClientProfile().id;if(profile!=='fe')throw Error('cuidado pessoal não disponível para este perfil');
 const user=await authService.ensurePulsoAuthReady();if(getClientProfile().id!==profile)throw Error('o perfil mudou · pedido não enviado');
 const response=await workbenchFetch('/api/pulso/self-care',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(authService.getCurrentUser()?.uid!==user.uid||getClientProfile().id!==profile)throw Error('a conta ou o perfil mudou · resultado preservado na fonte');
 if(!response.ok)throw Object.assign(Error(result.error||'cuidado indisponível'),{status:response.status});return result;
}
export const SELF_CARE_DELIVERY_PATTERN=/<pulso-care\s+context-id="([A-Za-z0-9_.:-]{1,160})"\s+object-id="([A-Za-z0-9_.:-]{1,160})"\s+revision="([0-9]+)"\s*\/>/g;
export function selfCareTargets(text:string):SelfCareTarget[]{return [...text.matchAll(SELF_CARE_DELIVERY_PATTERN)].map(x=>({kind:'self-care',bench:'cuidado',contextId:x[1],objectId:x[2],revision:Number(x[3])})).filter(x=>Number.isSafeInteger(x.revision)&&x.revision>0) as SelfCareTarget[];}
export const selfCareDay=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
