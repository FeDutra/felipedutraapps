export const RITMO_ENGINE = {id:'filmcraft',version:'0.20.1',location:'device',skillRef:'pulso-miniapp-workflows'} as const;
export const RITMO_ENGINE_ASSET_BASE='/engines/filmcraft-0.20.1';
export const MAX_MEDIA_BYTES=128*1024*1024;
export const MAX_PROJECT_BYTES=32*1024*1024;
export const MAX_CACHE_BYTES=512*1024*1024;
export type RitmoScope={ownerId:string;contextId:string};
export type RitmoAsset={name:string;blob:Blob;hash:string};
export type RitmoProject=RitmoScope & {id:string;name:string;kind:'project'|'model';folderId?:string;revision:string|null;updatedAt:number;assets:RitmoAsset[];engine:typeof RITMO_ENGINE;generationRequestIds?:string[]};
export type RitmoRevision={key:string;projectId:string;revision:string;blob:Blob;createdAt:number;assets:RitmoAsset[]};
export type RitmoExport={key:string;projectId:string;revision:string;blob:Blob;name:string;createdAt:number};
export function scopeKey(scope:RitmoScope){if(!scope.ownerId||!scope.contextId)throw Error('Entre na PULSO para abrir este acervo.');return JSON.stringify([scope.ownerId,scope.contextId]);}
export function projectKey(scope:RitmoScope,id:string){if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Projeto inválido.');return scopeKey(scope)+':'+id;}
export function assertBase(current:string|null,base:string|null,next:string){if(current!==base&&current!==next)throw Error('Conflito: outra janela salvou uma revisão. Seu trabalho continua no editor; exporte uma cópia antes de reabrir.');}
export function validateSize(bytes:number,limit:number){if(!Number.isSafeInteger(bytes)||bytes<1||bytes>limit)throw Error('Arquivo fora do limite deste piloto.');}
export async function blobHash(blob:Blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(b=>b.toString(16).padStart(2,'0')).join('');}
export function parseRitmoPreview(content:string):{projectId:string;revision:string}|null{const m=content.trim().match(/^<pulso-ritmo project="([a-f0-9-]{36})" revision="([a-f0-9]{64})" \/>$/);return m?{projectId:m[1],revision:m[2]}:null;}
export function previewDocument(projectId:string,revision:string){const s=`<pulso-ritmo project="${projectId}" revision="${revision}" />`;if(!parseRitmoPreview(s))throw Error('Prévia inválida.');return s;}
export function compatibleMediaName(name:string){return !!name&&name.length<200&&!/[\\/\x00-\x1f]/.test(name)&&/\.(mp4|mov|webm|mkv|wav|mp3|m4a|aac|ogg|flac|png|jpg|jpeg|webp)$/i.test(name);}
