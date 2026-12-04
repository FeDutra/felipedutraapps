export type PrumoRecordType='contract'|'document'|'obligation'|'renewal';
export type PrumoRecordStatus='draft'|'active'|'pending'|'fulfilled'|'expired';
export type PrumoRecord={
 id:string;ownerId:string;contextId:string;type:PrumoRecordType;status:PrumoRecordStatus;title:string;
 sourceType:string;sourceId:string;sourceRevision:string;responsible:string;dueDate:string;
 businessId:string;productId:string;offerId:string;campaignId:string;eixoTaskId:string;financeReferenceId:string;
 evidence:string[];notes:string;revision:number;createdAt:string;updatedAt:string;
};
export const emptyPrumoRecord=(ownerId:string,contextId:string,id=crypto.randomUUID(),now=new Date().toISOString()):PrumoRecord=>({id,ownerId,contextId,type:'obligation',status:'draft',title:'',sourceType:'',sourceId:'',sourceRevision:'',responsible:'',dueDate:'',businessId:'',productId:'',offerId:'',campaignId:'',eixoTaskId:'',financeReferenceId:'',evidence:[],notes:'',revision:0,createdAt:now,updatedAt:now});
export function preparePrumoRecord(record:PrumoRecord,expectedRevision:number,now=new Date().toISOString()){
 if(!record.title.trim()||!record.sourceType.trim()||!record.sourceId.trim())throw Error('informe título, tipo de fonte e ID nativo');
 if(record.ownerId.length<3||record.contextId.length<3)throw Error('titular ou contexto inválido');
 if(record.revision!==expectedRevision)throw Error('a revisão mudou · reabra o registro antes de salvar');
 return {...record,title:record.title.trim(),sourceType:record.sourceType.trim(),sourceId:record.sourceId.trim(),evidence:[...new Set(record.evidence.map(value=>value.trim()).filter(Boolean))],revision:record.revision+1,updatedAt:now};
}
