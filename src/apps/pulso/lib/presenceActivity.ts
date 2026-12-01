import {getAssistantResponseText, resolveAssistantIdentity} from './assistantIdentity';
import {conversationDate, runtimeBoilerplate, closedQuestionRequest} from './chatRequestPresentation';
import {isVisibleProgress} from './progressTimeline';

export type ActivityRecord = {
 id?:string;contextId?:string;requestType?:string;status?:string;archived?:boolean;
 requestedAt?:unknown;createdAt?:unknown;updatedAt?:unknown;input?:string;rawInput?:string;text?:string;message?:string;source?:string;originRequestId?:string;
 meta?:{originRequestId?:string;phase?:string;bridgeStatus?:string};
 openclawResult?:{responseText?:string;meta?:{originRequestId?:string}};
 [key:string]:unknown;
};
const time=(r:ActivityRecord)=>conversationDate(r.requestedAt||r.createdAt||r.updatedAt)?.getTime()||0;
const origin=(r:ActivityRecord)=>r.meta?.originRequestId||r.openclawResult?.meta?.originRequestId||r.originRequestId||r.id;
/** Projection only: no writes, replay, inferred percentages or generated narration. */
export function projectPresenceActivity(records:ActivityRecord[], contextId:string, sessionKey?:string) {
 const rows=records.filter(r=>r.contextId===contextId&&!r.archived&&!runtimeBoilerplate(r)&&!closedQuestionRequest(r)).sort((a,b)=>time(a)-time(b));
 const requests=rows.filter(r=>['conversation_command','local_interaction'].includes(r.requestType||''));
 const request=requests.at(-1);
 const id=request?.id||origin(rows.at(-1)||{});
 if(!id)return null;
 const group=rows.filter(r=>origin(r)===id||r.id===id);
 const comments=group.filter(r=>r.requestType==='progress_update'&&isVisibleProgress({phase:r.meta?.phase,text:r.text||r.message})).map(r=>({id:r.id,text:String(r.text||r.message),name:resolveAssistantIdentity(r,sessionKey).name}));
 // Canonical result wins over its derived active_message, once per request.
 const finalRecord=[request,...group.filter(r=>r!==request).reverse()].find(r=>r&&getAssistantResponseText(r).trim());
 const finalText=finalRecord?getAssistantResponseText(finalRecord):'';
 const pending=!finalText&&!!request&&!['error','timeout','cancelled','superseded','expired'].includes(request.status||'');
 const failed=!finalText&&['error','timeout'].includes(request?.status||'');
 return {id,contextId,createdAt:time(request||group[0]),title:String(request?.input||request?.rawInput||'resultado').slice(0,80),comments,finalText,pending,failed,name:resolveAssistantIdentity(finalRecord||request,sessionKey).name};
}
