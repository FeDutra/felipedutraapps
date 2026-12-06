import {getAssistantResponseText, resolveAssistantIdentity} from './assistantIdentity';
import {conversationDate, runtimeBoilerplate, closedQuestionRequest} from './chatRequestPresentation';
import {visibleConversationInput} from './visibleConversationInput';
import {isVisibleProgress} from './progressTimeline';
import {normalizeConversationAttachments,selectConversationAttachmentValue} from './conversationAttachments';

export type ActivityRecord = {
 id?:string;contextId?:string;requestType?:string;status?:string;archived?:boolean;
 requestedAt?:unknown;createdAt?:unknown;updatedAt?:unknown;input?:string;rawInput?:string;text?:string;message?:string;source?:string;originRequestId?:string;
 meta?:{originRequestId?:string;phase?:string;bridgeStatus?:string};
 workerMeta?:{steeredIntoActiveRun?:boolean;parentRequestId?:string};
 openclawResult?:{responseText?:string;meta?:{originRequestId?:string;steeredIntoActiveRun?:boolean;parentRequestId?:string}};
 [key:string]:unknown;
};
const time=(r:ActivityRecord)=>conversationDate(r.requestedAt||r.createdAt||r.updatedAt)?.getTime()||0;
const origin=(r:ActivityRecord)=>r.meta?.originRequestId||r.openclawResult?.meta?.originRequestId||r.originRequestId||r.id;
const continuationParent=(r:ActivityRecord)=>{
 const meta=r.workerMeta?.steeredIntoActiveRun?r.workerMeta:r.openclawResult?.meta;
 return meta?.steeredIntoActiveRun?meta.parentRequestId:undefined;
};
/** Projection only: no writes, replay, inferred percentages or generated narration. */
export function projectPresenceActivity(records:ActivityRecord[], contextId:string, sessionKey?:string, requestId?:string) {
 const rows=records.filter(r=>r.contextId===contextId&&!r.archived&&!runtimeBoilerplate(r)&&!closedQuestionRequest(r)).sort((a,b)=>time(a)-time(b));
 const requests=rows.filter(r=>['conversation_command','local_interaction'].includes(r.requestType||''));
 const latest=requestId?requests.find(r=>r.id===requestId):requests.at(-1);
 const id=latest?continuationParent(latest)||latest.id:origin(rows.at(-1)||{});
 const request=requests.find(r=>r.id===id)||latest;
 if(!id)return null;
 const group=rows.filter(r=>origin(r)===id||r.id===id||continuationParent(r)===id);
 const comments=group.filter(r=>r.requestType==='progress_update'&&isVisibleProgress({phase:r.meta?.phase,text:r.text||r.message})).map(r=>({id:r.id,text:String(r.text||r.message),name:resolveAssistantIdentity(r,sessionKey).name}));
 // Canonical result wins over its derived active_message, once per request.
 const finalRecord=[request,...group.filter(r=>r!==request).reverse()].find(r=>r&&getAssistantResponseText(r).trim());
 const finalText=finalRecord?getAssistantResponseText(finalRecord):'';
 const attachments=finalRecord?normalizeConversationAttachments(selectConversationAttachmentValue(finalRecord),contextId):[];
 const status=String(request?.status||'');
 const pending=['requested','queued_for_openclaw','processing_extraction','processing_openclaw'].includes(status);
 const failed=['error','failed','timeout','cancelled','expired'].includes(status);
 const meta=finalRecord?.openclawResult?.meta as {taskOutcome?:{state?:string;evidence?:string}}|undefined;
 const outcome=meta?.taskOutcome;
 const demand=(request?.context as {workDemand?:{taskId?:string;projectId?:string}}|undefined)?.workDemand;
 const taskTarget=demand?.taskId&&demand?.projectId&&/^[a-zA-Z0-9_-]+$/.test(demand.taskId)&&/^[a-zA-Z0-9_-]+$/.test(demand.projectId)?{taskId:demand.taskId,projectId:demand.projectId}:null;
 const state=pending?'em andamento':failed?'interrompido':outcome?.state==='completed'&&outcome.evidence?'concluído':outcome?.state==='awaiting_user'?'aguardando você':outcome?.state==='blocked'?'bloqueado':outcome?.state==='continue'?'pendente':finalText?'resposta':'sem retorno';
 return {id,contextId,createdAt:time(request||group[0]),title:(request?visibleConversationInput(request):'resultado').slice(0,100),comments,finalText,attachments,attachments,pending,failed,state,taskTarget,name:resolveAssistantIdentity(finalRecord||request,sessionKey).name};
}
