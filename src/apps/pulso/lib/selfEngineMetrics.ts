import type {SelfEngineObject} from './selfCare';
import {selfCareDay} from './selfCareDates';
export function dayOffset(day:string,offset:number){const d=new Date(day+'T12:00:00-03:00');d.setUTCDate(d.getUTCDate()+offset);return selfCareDay(d);}
export function shortDay(day:string){return new Date(day+'T12:00:00-03:00').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',weekday:'short'}).replace('.','');}
export function dayLabel(day:string){return new Date(day+'T12:00:00-03:00').toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'short'});}
export function habitDone(item:SelfEngineObject,day=selfCareDay()){return !!item.history?.find(x=>x.date?.slice(0,10)===day)?.done;}
export function habitStreak(item:SelfEngineObject,today=selfCareDay()){let day=habitDone(item,today)?today:dayOffset(today,-1),n=0;while(n<3660&&habitDone(item,day)){n++;day=dayOffset(day,-1);}return n;}
export function weekActivity(items:SelfEngineObject[],engine:string,today=selfCareDay()){return Array.from({length:7},(_,i)=>{const day=dayOffset(today,i-6);const count=items.reduce((n,o)=>n+(engine==='beaver'?(habitDone(o,day)?1:0):(o.history||[]).filter(h=>h.date&&(h.date.includes('T')?selfCareDay(new Date(h.date)):h.date)===day).length),0);return {day,count};});}
export function monthDays(month:string){const first=month+'-01',date=new Date(first+'T12:00:00-03:00'),pad=(date.getUTCDay()+6)%7;return Array.from({length:42},(_,i)=>dayOffset(first,i-pad));}
export const readingState=(o:SelfEngineObject)=>o.progress>=100?'concluído':o.progress>0?'lendo':'por ler';
