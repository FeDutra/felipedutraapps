import {normalizeAmbientes,type AmbienteView} from './ambientes';
export type CrossEnvironmentNotice<T=unknown>={id:string;contextId:string;contextLabel:string;ambiente:string;text:string;attachments:T[]};
export function projectCrossEnvironmentNotice<T>(input:{id:string;contextId:string;text:string;attachments:T[]},session:{contextId:string;label:string;originAmbiente?:string;ambienteIds?:unknown}|undefined,current:AmbienteView):CrossEnvironmentNotice<T>|null{
 const source=session?.originAmbiente||normalizeAmbientes(session?.ambienteIds)[0];
 if(!source||current==='principal'||source===current)return null;
 return{id:input.id,contextId:input.contextId,contextLabel:session?.label||input.contextId,ambiente:source,text:input.text,attachments:input.attachments};
}
export function mergeCrossEnvironmentNotice<T>(current:CrossEnvironmentNotice<T>[],notice:CrossEnvironmentNotice<T>,limit=5){return current.some(item=>item.id===notice.id)?current:[notice,...current].slice(0,limit);}
