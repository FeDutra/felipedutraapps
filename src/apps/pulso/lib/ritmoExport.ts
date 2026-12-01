import {blobHash,compatibleMediaName,type RitmoProject} from './ritmo';
import {parseRitmoDocument,validateRitmoMedia,ritmoDuration} from './ritmoDocument';
export const RITMO_EXPORT_CHUNK=8*1024*1024;
export type RenderPart={ref:string;bytes:number;sha256:string};
export type RenderFile={name:string;bytes:number;sha256:string;parts:RenderPart[]};
export type RitmoRenderManifest={schema:'pulso.ritmo.render.v1';ownerId:string;contextId:string;projectId:string;revision:string;name:string;project:RenderFile;media:RenderFile[]};
export async function checkRitmoExport(p:RitmoProject,blob:Blob){
 if(!p.revision||await blobHash(blob)!==p.revision)throw Error('a revisão mudou · salve antes de exportar');
 const d=parseRitmoDocument(await blob.text());validateRitmoMedia(d,p.assets);
 if(ritmoDuration(d)<=0)throw Error('a montagem está vazia');
 for(const a of p.assets)if(!compatibleMediaName(a.name)||await blobHash(a.blob)!==a.hash)throw Error('mídia divergente: '+a.name);
 if(new Set(p.assets.map(a=>a.name)).size!==p.assets.length)throw Error('mídias com nomes duplicados');
 return d;
}
export function ritmoRenderPrompt(m:RitmoRenderManifest,manifestRef:string){
 return ['RITMO · exportar a revisão salva em MP4, sem gerar ou cobrar nos fornecedores.',
 'Use o worker nativo documentado em docs/PULSO-RITMO-PRODUCTION-v0.1.md e a skill pulso-miniapp-workflows. Não reinterpretar/recriar a timeline.',
 JSON.stringify({operation:'ritmo.render',manifestRef,ownerId:m.ownerId,contextId:m.contextId,projectId:m.projectId,revision:m.revision}),
 'Confira escopo, hashes e mídias; execute o FilmCraft CLI em CPU na VPS. Preserve originais. Entregue o MP4 no próprio chat usando MEDIA: seguido do caminho absoluto do resultado; não apenas um path. Relate falha se o export ou a decodificação falhar. Não apresentar vídeo antigo como revisão nova.'
 ].join('\n');
}
