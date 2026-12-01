import type {createCampaignPlan} from './campaignModels';
export type CampaignPlan = ReturnType<typeof createCampaignPlan>;
export type OfferBrief = {product:string; offer:string; revenue:string; costs:string; access:string};
export type ActionBrief = {channel:string; audience:string; assignee:string; date:string; state:'draft'|'ready'; evidence:string};
export type CampaignEditing = {title:string; offers:Partial<Record<'entry'|'main',OfferBrief>>; actions:Record<string,ActionBrief>; notes:string};
export type CampaignRecord = {id:string; contextId:string; businessId:string; revision:number; demo:boolean; plan:CampaignPlan; editing:CampaignEditing};
export const emptyOffer=():OfferBrief=>({product:'',offer:'',revenue:'',costs:'',access:''});
export const emptyAction=():ActionBrief=>({channel:'',audience:'',assignee:'',date:'',state:'draft',evidence:''});
export function initialEditing(plan:CampaignPlan):CampaignEditing {
 return {title:plan.title,notes:'',offers:Object.fromEntries((plan.model.id==='paid_immersion'?['entry','main']:['main']).map(role=>[role,emptyOffer()])),actions:Object.fromEntries(plan.phases.flatMap(p=>p.actions.map(a=>[a.id,{...emptyAction(),channel:a.channel||'',audience:a.audience||''}])))};
}
/** Readiness is preparation, never proof of publication, payment or access. */
export function campaignReading(record:CampaignRecord) {
 const missing:{label:string;role?:'entry'|'main';actionId?:string}[]=[];
 const labels:Record<keyof OfferBrief,string>={product:'produto',offer:'condições da oferta',revenue:'fonte das receitas',costs:'critério dos custos',access:'entrega e acesso'};
 const roles:('entry'|'main')[]=record.plan.model.id==='paid_immersion'?['entry','main']:['main'];
 for(const role of roles)for(const field of Object.keys(labels) as (keyof OfferBrief)[])if(!record.editing.offers[role]?.[field]?.trim())missing.push({role,label:`${role==='entry'?'ingresso':'principal'} · ${labels[field]}`});
 const actions=record.plan.phases.flatMap(p=>p.actions);
 for(const action of actions){const brief=record.editing.actions[action.id];if(!brief?.assignee?.trim())missing.push({actionId:action.id,label:action.title+' · responsável'});if(!brief?.date)missing.push({actionId:action.id,label:action.title+' · data'});if(brief?.state==='ready'&&!brief.evidence.trim())missing.push({actionId:action.id,label:action.title+' · evidência da preparação'});}
 const prepared=actions.filter(a=>{const b=record.editing.actions[a.id];return b?.state==='ready'&&b.evidence.trim()&&b.assignee.trim()&&b.date}).length;
 return {missing,prepared,total:actions.length,next:missing[0]||null};
}
