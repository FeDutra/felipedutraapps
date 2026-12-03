/** UI projection only: retain all original records and answers in their source. */
export function closedQuestionRequest(request: {source?:string;question?:{status?:string;expiresAtMs?:number}}, now=Date.now()) {
 const q=request.question;
 return request.source==='openclaw_question' && !!q && (['cancelled','superseded','expired'].includes(q.status||'') || q.status==='pending' && !!q.expiresAtMs && q.expiresAtMs<now);
}
export function conversationDate(value: unknown): Date | null {
 if(!value)return null;
 const v=value as {toDate?:()=>Date;seconds?:number};
 const date=typeof v.toDate==='function'?v.toDate():typeof v.seconds==='number'?new Date(v.seconds*1000):new Date(value as string|number);
 return Number.isFinite(date.getTime())?date:null;
}

/** Infrastructure incidents stay in runtime records, not in the agent's voice. */
export function runtimeBoilerplate(request: {requestType?:string;source?:string;text?:string;message?:string;meta?:{bridgeStatus?:string;phase?:string;originRequestId?:string};openclawResult?:{responseText?:string}}) {
 const text=request.openclawResult?.responseText||request.text||request.message||'';
 if(request.requestType==='active_message' && request.source==='openclaw_active_delivery' && request.meta?.bridgeStatus==='error')return true;
 return request.requestType==='progress_update' && ['error','timeout','interrupted'].includes(request.meta?.phase||'') && /^(?:A execução foi interrompida antes de produzir|A tentativa terminou sem resposta|Esta tentativa foi interrompida)/.test(text);
}

/** Response-bearing states, including proposal lifecycle after reload. */
export const VISIBLE_RESPONSE_STATUSES = ['success', 'completed', 'proposal_ready', 'needs_approval', 'needs_clarification', 'blocked', 'waiting_user_approval', 'approved_by_user', 'rejected_by_user', 'executed', 'execution_blocked'];
