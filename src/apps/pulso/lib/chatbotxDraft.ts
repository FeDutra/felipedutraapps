import type {ChatbotxFlow} from './chatbotx';
export type ChatbotxDraftSnapshot={flow:ChatbotxFlow;texts:string[];request?:{id:string;payload:string}|null};
/** A clean cached snapshot is not an edit. A newer canonical version wins;
 * only actual unsaved text may retain an older base, explicitly conflicted. */
export function resolveChatbotxDraft(source:ChatbotxFlow,saved?:ChatbotxDraftSnapshot|null){
 const matches=!!saved&&saved.flow?.contextId===source.contextId&&saved.flow.id===source.id&&Array.isArray(saved.texts)&&Array.isArray(saved.flow.messages)&&saved.texts.length===saved.flow.messages.length&&saved.texts.every(t=>typeof t==='string');
 const sameRevision=matches&&saved.flow.revision===source.revision;
 const dirty=matches&&saved.texts.some((text,i)=>text!==saved.flow.messages[i]?.text);
 const conflict=dirty&&!sameRevision;
 const useSaved=matches&&(sameRevision||dirty);
 return {flow:conflict?saved!.flow:source,texts:useSaved?saved!.texts:source.messages.map(m=>m.text),conflict:conflict?source:null,request:useSaved?saved!.request||null:null};
}
