import {workbenchFetch as fetch} from '@/apps/pulso/services/workbenchTransport';
import {authService} from '@/shared/services/authService';
import type {PartialBlock} from '@blocknote/core';
export type EmailNode={id:string;kind:'email'|'wait'|'condition';name:string;emailId?:number;minutes?:number;field?:string;operator?:string;value?:string;next?:string|null;yes?:string|null;no?:string|null};
export type EmailGraph={entry:string;nodes:EmailNode[]};
export type EngineEmail={id:number;name:string;subject:string;preheader:string;sender:string;body:string;blocks:PartialBlock[]|null;revision:string;published:boolean;html:string};
export type SegmentRule={field:string;operator:string;value:string;glue:string};
export type EngineCampaign={id:number;demo?:boolean;name:string;state:string;revision:string;graph:EmailGraph;emails:EngineEmail[];segments:{id:number;name:string;rules:SegmentRule[];revision:string}[];entry:string;activation:string};
export async function emailRequest<T>(input:Record<string,unknown>):Promise<T>{const u=await authService.ensurePulsoAuthReady();const r=await fetch('/api/pulso/vinculo/autoresponder',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+await u.getIdToken()},body:JSON.stringify(input),signal:AbortSignal.timeout(90000)});const d=await r.json();if(!r.ok)throw Error(d.error||'motor indisponível');if(authService.getCurrentUser()?.uid!==u.uid)throw Error('a conta mudou');return d;}
export const fieldLabels=[['email','e-mail'],['firstname','nome'],['lastname','sobrenome'],['city','cidade'],['country','país'],['company','organização']];
export const operatorLabels=[['=','é igual a'],['!=','é diferente de'],['like','contém (%valor%)'],['!like','não contém (%valor%)'],['empty','está vazio'],['!empty','está preenchido']];
