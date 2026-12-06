export type EixoMeta={popup?:boolean;whatsappTarget?:{chatId:string;name:string;kind?:string};whatsappRequestId?:string;whatsappStatus?:string;whatsappEvidence?:string;agentId?:string;executionClass?:string;schedulerError?:string;autoRun?:boolean;lastEvidence?:string;lastResult?:string;projectId?:string;ambiente:string;demo?:boolean;stage?:string;contextId?:string;requestId?:string;reason?:string;notify?:boolean;deliveryError?:string;recordedAt?:string};
export type EixoTask={id:string;title:string;description?:string;priority:number;project_id:string;due?:{date:string;time?:string;tz?:string}|null;recurrence?:string|null;completed_at?:number|null;blocked_by?:string[];revision:string;pulso:EixoMeta;execution?:{requestId?:string;status:string;response?:string;error?:string;outcome?:{state?:string;summary?:string;evidence?:string}}};
export type EixoProject={id:string;name:string;description?:string;pulso:EixoMeta};
export type EixoReminder={id:string;task_id:string;fire_at?:number;dismissed_at?:number;pulso:EixoMeta};
export type EixoData={profileExecution?:boolean;tasks:EixoTask[];projects:EixoProject[];reminders:EixoReminder[];version:string;devicePush:string};
export type EixoDraft={taskId?:string;revision?:string;autoRun:boolean;executionClass:string;title:string;description:string;projectId:string;agentId:string;priority:number;status:string;dueDate:string;dueTime:string;recurrence:string;blockedBy:string[];requestId:string};
export const newDraft=(projectId:string):EixoDraft=>({autoRun:false,executionClass:'simple',title:'',description:'',projectId,agentId:'user',priority:3,status:'open',dueDate:'',dueTime:'',recurrence:'',blockedBy:[],requestId:'eixo_'+crypto.randomUUID()});
export const editDraft=(t:EixoTask):EixoDraft=>({...newDraft(t.project_id),autoRun:!!t.pulso.autoRun,executionClass:t.pulso.executionClass||'simple',taskId:t.id,revision:t.revision,title:t.title,description:t.description||'',agentId:t.pulso.agentId||'user',priority:t.priority,status:t.completed_at?'completed':t.pulso.stage||'open',dueDate:t.due?.date||'',dueTime:t.due?.time||'',recurrence:t.recurrence||'',blockedBy:t.blocked_by||[]});
export function executionLabel(t:EixoTask){const s=t.execution?.status;if(!t.pulso.requestId)return 'não encaminhada';if(s==='unavailable')return 'execução indisponível';if(['success','completed'].includes(s||''))return t.execution?.outcome?.state==='blocked'?'bloqueada':t.execution?.outcome?.state==='awaiting_user'?'aguardando você':'retorno disponível';if(['processing','processing_openclaw','running','in_progress'].includes(s||''))return 'em execução';if(['failed','error','timeout','cancelled'].includes(s||''))return 'execução interrompida';return 'na fila';}
export const stageOf=(t:EixoTask)=>t.completed_at?'completed':t.pulso.stage||'open';
export const dueLabel=(t:EixoTask)=>t.due?`${t.due.date.split('-').reverse().join('/')}${t.due.time?' · '+t.due.time:''}`:'sem prazo';

export function defaultReminderTime(task?:EixoTask,now=Date.now()){
 const due=task?.due?.date?Date.parse(task.due.date+'T'+(task.due.time||'09:00')+':00-03:00')-900000:0;
 return new Date((due>now?due:now+3600000)-3*3600000).toISOString().slice(0,16);
}
