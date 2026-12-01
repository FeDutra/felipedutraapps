import type {PulsoMiniapp} from './miniappShell';
export type MiniappBinding={app:string;contextId:string;localEdit?:boolean;projectId?:string;name?:string;revision?:string;pageId?:string;dirty?:boolean;system?:string;direction?:string};
export function bindingMatches(app:PulsoMiniapp|null,binding:MiniappBinding|null,contextId:string){return !app||!!binding&&binding.app===app&&binding.contextId===contextId;}
export function miniappAgentMessage(app:PulsoMiniapp|null,binding:MiniappBinding|null,contextId:string,text:string){
 if(!bindingMatches(app,binding,contextId))throw Error('miniapp_context_mismatch');
 if(!app)return text;
 const b=binding!;
 return `[PULSO · ${app.toUpperCase()} · Lótus coordena]\nContexto: ${b.contextId}\nProjeto: ${b.projectId||'conversa livre · sem projeto selecionado'}\nNome: ${b.name||''}\nRevisão-base: ${b.revision||'não selecionada'}\nPeça: ${b.pageId||'conversa geral do projeto'}\nSystem (referência; catálogo não resolvido): ${b.system||'não selecionado'}\nDireção do projeto: ${b.direction||'não definida'}\nAlterações locais pendentes: ${b.dirty?'sim · não aplicar sobre a revisão anterior':'não'}\n${b.localEdit?'Esta mesa aceita alterações pelo contrato workspace-edit; sem snapshot e requestId correspondentes, não aplicar nem afirmar execução.':(app==='ritmo'||app==='verbo'||app==='eco')?'O acesso do agente à edição local ainda não está conectado. Não afirmar execução.':'Confirme versão na fonte antes de editar.'}\n\n${text}`;
}
