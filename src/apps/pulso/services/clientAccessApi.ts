'use client';
import {authService} from '@/shared/services/authService';
import {workbenchFetch} from './workbenchTransport';

export type VerifiedActor={uid:string;email:string;name?:string;subjectId?:string};
export function verifiedActorLabel(actor:VerifiedActor|undefined){
  if(!actor)return '';
  const known:Record<string,string>={fe:'Fe','sara-perondi':'Sara','gabriela-frinhani':'Gabi'};
  return (actor.subjectId&&known[actor.subjectId])||actor.name||actor.email;
}
export async function clientProfilesRequest<T>(input:unknown):Promise<T>{
  return clientAccessRequest<T>('/api/pulso/client-profiles',input);
}
export async function clientAccessRequest<T>(path:'/api/pulso/client-profiles'|'/api/pulso/verbo-documents'|'/api/pulso/client-sessions',input:unknown):Promise<T>{
  const user=await authService.ensurePulsoAuthReady();
  const response=await workbenchFetch(path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},body:JSON.stringify(input),cache:'no-store'});
  const data=await response.json();
  if(!response.ok){
    if(response.status===401||response.status===403)window.dispatchEvent(new CustomEvent('pulso:client-access-denied',{detail:{status:response.status}}));
    throw Object.assign(Error(data.error||'não foi possível confirmar o acesso'),{status:response.status});
  }
  return data as T;
}
