export type FormaSystem={id:string;contextId:string;name:string;version:number;brief:string;reference:string;status:'draft'};
export type FormaCreation={format:string;brand:string;intent:string;reference:string;brief:string;modelId:string;systemId:string};
export const emptyCreation:FormaCreation={format:'',brand:'',intent:'adaptar',reference:'',brief:'',modelId:'',systemId:''};
export function parseFormaSystems(raw:string,contextId:string):FormaSystem[]{
 try{const data:unknown=JSON.parse(raw);if(!Array.isArray(data))return [];return data.filter((s):s is FormaSystem=>!!s&&s.contextId===contextId&&typeof s.id==='string'&&typeof s.name==='string'&&s.name.length<=80&&typeof s.brief==='string'&&s.brief.length<=6000&&typeof s.reference==='string'&&s.reference.length<=2000&&Number.isSafeInteger(s.version)&&s.version>0&&s.status==='draft');}catch{return [];}
}
export function creationContext(draft:FormaCreation,contextId:string,system?:FormaSystem,model?:{id:string;version:string;source:string}){
 if(system&&system.contextId!==contextId)throw Error('context_mismatch');
 return {schemaVersion:1,contextId,format:draft.format||'definir em conversa',brand:draft.brand||null,brief:draft.brief,reference:draft.reference,referenceIntent:draft.intent,model:model||null,designSystem:system?{...system}:null,contextPolicy:'Use primeiro o contexto autorizado deste projeto e a identidade já vinculada. A escolha explícita deste pedido prevalece. Se não houver sistema selecionado, consulte os vínculos disponíveis. Se faltar contexto ou houver ambiguidade, pergunte e ofereça as opções. Sistemas em rascunho são propostas, não identidade aprovada. Um print não comprova um sistema completo. Preserve origem e versão; instancie modelos sem sobrescrever a matriz. Para área de membros, diferencie protótipo visual de autenticação e controle de acesso reais.'};
}
export function creationPrompt(draft:FormaCreation,contextId:string,system?:FormaSystem,model?:{id:string;version:string;source:string}){
 const data=creationContext(draft,contextId,system,model);
 return [
  'Quero criar com a FORMA: '+data.format+'.',
  data.brand?'Marca / projeto: '+data.brand:'Marca / projeto: usar o contexto desta conversa.',
  data.brief?'Objetivo: '+data.brief:'',
  data.reference?'Referência: '+data.reference+'\nComo usar: '+data.referenceIntent: data.referenceIntent==='extrair sistema'?'Quero extrair um design system das referências. Se ainda não as tiver, peça os arquivos ou links.':'',
  data.model?'Modelo Open Design: '+data.model.id+' · v'+data.model.version+'\nOrigem: '+data.model.source:'',
  data.designSystem?'Design system escolhido: '+data.designSystem.name+' · v'+data.designSystem.version+' (rascunho)\nRegras: '+data.designSystem.brief+'\nFonte: '+(data.designSystem.reference||'a confirmar'):'Design system: consultar o contexto do projeto; se faltar ou houver mais de uma opção, perguntar e oferecer a seleção.',
  'Prepare um rascunho para revisão, sem publicar nem enviar externamente. Preserve a versão do sistema e a matriz do modelo.'
 ].filter(Boolean).join('\n\n');
}
