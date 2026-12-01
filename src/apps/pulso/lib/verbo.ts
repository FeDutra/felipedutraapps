import type {PartialBlock} from '@blocknote/core';
export type VerboPart={id:string;title:string;text:string;blocks?:PartialBlock[]};
export type VerboProject={id:string;folderId:string;title:string;brief:string;parts:VerboPart[];fragments:VerboPart[];revision:number;versions:{id:string;at:number;title:string;brief:string;parts:VerboPart[];fragments:VerboPart[]}[]};
export type VerboBook={schema:1;stamp:string;folders:{id:string;name:string}[];projects:VerboProject[]};
export const emptyVerbo=():VerboBook=>({schema:1,stamp:'',folders:[],projects:[]});
export function verboKey(owner:string,context:string){if(!owner||!context)throw Error('conta e contexto obrigatórios');return 'pulso:verbo:v1:'+JSON.stringify([owner,context]);}
export function parseVerbo(raw:string|null):VerboBook{if(!raw)return emptyVerbo();const b=JSON.parse(raw);if(b.schema!==1||typeof b.stamp!=='string'||!Array.isArray(b.folders)||!Array.isArray(b.projects)||b.folders.some((f:{id:string;name:string})=>!f||typeof f.id!=='string'||typeof f.name!=='string')||b.projects.some((p:VerboProject)=>!p||typeof p.id!=='string'||typeof p.title!=='string'||typeof p.brief!=='string'||!b.folders.some((f:{id:string})=>f.id===p.folderId)||!Number.isInteger(p.revision)||!Array.isArray(p.versions)||!Array.isArray(p.fragments)||!Array.isArray(p.parts)||[...p.parts,...p.fragments].some(s=>!s||typeof s.id!=='string'||typeof s.title!=='string'||typeof s.text!=='string'||(s.blocks!==undefined&&!Array.isArray(s.blocks)))))throw Error('acervo VERBO inválido; original preservado');return b;}
export function saveVerbo(storage:Pick<Storage,'getItem'|'setItem'>,key:string,base:VerboBook,next:VerboBook){const current=parseVerbo(storage.getItem(key));if(current.stamp!==base.stamp)throw Error('outra aba alterou este acervo; reabra antes de editar');const saved={...next,stamp:crypto.randomUUID()};parseVerbo(JSON.stringify(saved));storage.setItem(key,JSON.stringify(saved));return saved;}
export function versionVerbo(p:VerboProject):VerboProject{return {...p,revision:p.revision+1,versions:[...p.versions,{id:crypto.randomUUID(),at:Date.now(),title:p.title,brief:p.brief,parts:structuredClone(p.parts),fragments:structuredClone(p.fragments)}]};}
export function verboMarkdown(p:VerboProject){return '# '+p.title+'\n\n'+p.parts.map(s=>'## '+s.title+'\n\n'+s.text).join('\n\n');}

// Keep prior Markdown intact: old records acquire editor JSON only after an edit.
export function openVerboWork(book:VerboBook):{book:VerboBook;project:VerboProject;created:boolean}{
 const latest=book.projects.at(-1);if(latest)return {book,project:latest,created:false};
 const folder=book.folders[0]||{id:crypto.randomUUID(),name:'rascunhos'};
 const project:VerboProject={id:crypto.randomUUID(),folderId:folder.id,title:'sem título',brief:'',parts:[{id:crypto.randomUUID(),title:'abertura',text:''}],fragments:[],revision:0,versions:[]};
 return {book:{...book,folders:book.folders.length?book.folders:[folder],projects:[project]},project,created:true};
}
