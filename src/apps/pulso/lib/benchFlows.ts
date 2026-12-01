import type {BenchData,BenchDraft} from './benchDrafts';
import type {WorkspaceOperation} from './workspaceEdits';
export type BenchStep={id:string;kind:'trigger'|'condition'|'wait'|'action'|'stage';name:string;detail:string};
export type BenchFlow={id:string;kind:'automation'|'funnel';name:string;steps:BenchStep[];state:'draft';demo:boolean};
export function newFlow(kind:BenchFlow['kind']):BenchFlow{return {id:crypto.randomUUID(),kind,name:kind==='automation'?'nova automação':'novo funil',state:'draft',demo:false,steps:kind==='automation'?[{id:crypto.randomUUID(),kind:'trigger',name:'entrada',detail:'defina o evento de entrada'},{id:crypto.randomUUID(),kind:'action',name:'preparar rascunho',detail:'sem envio automático'}]:['entrada','qualificação','proposta','conversão'].map(name=>({id:crypto.randomUUID(),kind:'stage',name,detail:''}))};}
function text(v:unknown,max=6000){if(typeof v!=='string'||v.length>max)throw Error('texto inválido');return v;}
export function validateFlow(raw:unknown):BenchFlow{
 const f=raw as BenchFlow;if(!f||!['automation','funnel'].includes(f.kind)||f.state!=='draft'||!Array.isArray(f.steps)||f.steps.length<1||f.steps.length>32)throw Error('fluxo inválido; apenas rascunhos são aceitos');
 const id=text(f.id,100),name=text(f.name,160);if(!id)throw Error('identidade obrigatória');const ids=new Set();
 return {id,name,kind:f.kind,state:'draft',demo:!!f.demo,steps:f.steps.map(s=>{const sid=text(s.id,100);if(!sid||ids.has(sid)||!['trigger','condition','wait','action','stage'].includes(s.kind))throw Error('etapa inválida');ids.add(sid);return {id:sid,kind:s.kind,name:text(s.name,160),detail:text(s.detail,4000)};})};
}
export function applyBenchOperations(data:BenchData,ops:WorkspaceOperation[]):BenchData{
 const next={...data,drafts:[...data.drafts],flows:[...(data.flows||[])]};
 for(const op of ops){if(op.op==='flow.upsert'){const f=validateFlow(op.flow);next.flows=[...next.flows.filter(x=>x.id!==f.id),f];}else if(op.op==='draft.upsert'){const r=op.draft as BenchDraft;if(!r||typeof r.demo!=='boolean'||r.stage!=='rascunho')throw Error('apenas rascunhos locais');const d:BenchDraft={id:text(r.id,100),name:text(r.name,160),channel:text(r.channel,40),target:text(r.target,1000),body:text(r.body,12000),date:text(r.date,10),stage:'rascunho',demo:r.demo};if(!d.id||!d.name||d.date&&!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw Error('rascunho inválido');if(r.campaign){const c=r.campaign;d.campaign={subject:text(c.subject,300),preheader:text(c.preheader,500),sender:text(c.sender,254),segment:text(c.segment,1000),flowId:text(c.flowId,100)};}else{const old=next.drafts.find(x=>x.id===d.id);if(old?.campaign)d.campaign=old.campaign;}next.drafts=[...next.drafts.filter(x=>x.id!==d.id),d];}else throw Error('operação não disponível');}
 return next;
}
