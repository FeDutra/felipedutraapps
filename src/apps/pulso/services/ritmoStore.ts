'use client';
import {authService} from '../../../shared/services/authService';
import {scopeKey,projectKey,assertBase,blobHash,validateSize,MAX_CACHE_BYTES,MAX_PROJECT_BYTES,RITMO_ENGINE,type RitmoScope,type RitmoProject,type RitmoRevision,type RitmoExport} from '../lib/ritmo';
let opening:Promise<IDBDatabase>|undefined;
function authorized(scope:RitmoScope){scopeKey(scope);if(authService.getCurrentUser()?.uid!==scope.ownerId)throw Error('Conta não autorizada para este acervo local.');}
function database(){return opening??=(new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pulso:ritmo:v1',2);r.onupgradeneeded=()=>{for(const n of ['projects','revisions','exports','folders'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'key'});};r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();opening=undefined;};resolve(r.result);};r.onerror=()=>{opening=undefined;reject(r.error);};r.onblocked=()=>{opening=undefined;reject(Error('Feche outras janelas antigas do RITMO para atualizar o acervo.'));};}));}
function req<T>(r:IDBRequest<T>){return new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function complete(t:IDBTransaction){return new Promise<void>((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error||Error('Não foi possível salvar. Preserve a aba e exporte uma cópia.'));t.onerror=()=>reject(t.error);});}
async function transaction<T>(stores:string[],mode:IDBTransactionMode,fn:(t:IDBTransaction)=>Promise<T>){const db=await database(),t=db.transaction(stores,mode),done=complete(t);try{const result=await fn(t);await done;return result;}catch(e){try{t.abort();}catch{}await done.catch(()=>{});throw e;}}
export async function listRitmoProjects(scope:RitmoScope){authorized(scope);const prefix=scopeKey(scope)+':';return transaction(['projects'],'readonly',async t=>(await req(t.objectStore('projects').getAll()) as (RitmoProject&{key:string})[]).filter(p=>p.key.startsWith(prefix)).sort((a,b)=>b.updatedAt-a.updatedAt));}
// Fixed IDs are scoped by authenticated owner/context. Install atomically, never overwrite edits.
export async function ensureRitmoDemo(scope:RitmoScope,blob:Blob){
 authorized(scope);validateSize(blob.size,MAX_PROJECT_BYTES);await checkRitmoCapacity(scope,blob.size*2);
 const revision=await blobHash(blob);
 return transaction(['projects','revisions'],'readwrite',async t=>{
  const store=t.objectStore('projects');let demo:RitmoProject|null=null;
  for(const [id,name,kind] of [
   ['ace00001-0000-4000-8000-000000000001','demonstração · edição livre','project'],
   ['ace00001-0000-4000-8000-000000000002','modelo padrão · demonstração','model'],
  ] as const){
   const key=projectKey(scope,id);let p=await req(store.get(key)) as RitmoProject|undefined;
   if(!p){p={...scope,id,name,kind,revision,updatedAt:Date.now(),assets:[],engine:RITMO_ENGINE};await req(store.add({...p,key}));await req(t.objectStore('revisions').add({key:key+':'+revision,projectId:id,revision,blob,assets:[],createdAt:p.updatedAt} satisfies RitmoRevision));}
   if(kind==='project')demo=p;
  }
  return demo!;
 });
}
export async function createRitmoProject(scope:RitmoScope,name:string,source?:RitmoProject){authorized(scope);scopeKey(scope);if(source&&(source.ownerId!==scope.ownerId||source.contextId!==scope.contextId))throw Error('Modelo de outro contexto.');if(!name.trim()||name.length>160)throw Error('Dê um nome ao projeto.');const p:RitmoProject={...scope,id:crypto.randomUUID(),name:name.trim(),kind:'project',revision:null,updatedAt:Date.now(),assets:source?.assets||[],engine:RITMO_ENGINE};return transaction(['projects'],'readwrite',async t=>{await req(t.objectStore('projects').add({...p,key:projectKey(scope,p.id)}));return p;});}
export async function readRitmoProject(scope:RitmoScope,id:string){authorized(scope);const key=projectKey(scope,id);return transaction(['projects'],'readonly',async t=>{const p=await req(t.objectStore('projects').get(key)) as RitmoProject|undefined;if(!p)throw Error('Projeto não disponível nesta conta/contexto/dispositivo.');return p;});}
export async function ensureRitmoPilotProject(project:RitmoProject,blob:Blob){
 authorized(project);validateSize(blob.size,MAX_PROJECT_BYTES);const revision=await blobHash(blob),key=projectKey(project,project.id);
 return transaction(['projects','revisions'],'readwrite',async t=>{
  const store=t.objectStore('projects'),existing=await req(store.get(key)) as RitmoProject|undefined;if(existing)return existing;
  const next={...project,revision,updatedAt:Date.now()};await req(store.add({...next,key}));await req(t.objectStore('revisions').add({key:key+':'+revision,projectId:next.id,revision,blob,assets:next.assets,createdAt:next.updatedAt} satisfies RitmoRevision));return next;
 });
}
export async function readRitmoRevision(scope:RitmoScope,id:string,revision:string){authorized(scope);if(!/^[a-f0-9]{64}$/.test(revision))throw Error('Revisão inválida.');const key=projectKey(scope,id)+':'+revision;return transaction(['revisions'],'readonly',async t=>{const r=await req(t.objectStore('revisions').get(key)) as RitmoRevision|undefined;if(!r)throw Error('Esta revisão não está disponível neste dispositivo.');return r;});}
export async function saveRitmoProject(project:RitmoProject,blob:Blob){authorized(project);validateSize(blob.size,MAX_PROJECT_BYTES);const revision=await blobHash(blob),key=projectKey(project,project.id);return transaction(['projects','revisions'],'readwrite',async t=>{const store=t.objectStore('projects');const current=await req(store.get(key)) as RitmoProject|undefined;if(!current)throw Error('Projeto ausente.');assertBase(current.revision,project.revision,revision);const next={...project,revision,updatedAt:Date.now()};await req(t.objectStore('revisions').put({key:key+':'+revision,projectId:project.id,revision,blob,assets:project.assets,createdAt:next.updatedAt} satisfies RitmoRevision));await req(store.put({...next,key}));return next;});}
export async function checkRitmoCapacity(scope:RitmoScope,incoming:number){scopeKey(scope);const usage=await transaction(['projects','revisions','exports'],'readonly',async t=>{const rows=await Promise.all(['projects','revisions','exports'].map(n=>req(t.objectStore(n).getAll())));const blobs=new Map<string,number>();let bytes=0;for(const row of rows.flat()){if(typeof row.key!=='string')continue; // global origin ceiling, not a per-account loophole
if(row.blob)bytes+=row.blob.size;for(const a of row.assets||[])blobs.set(a.hash,a.blob.size);}return bytes+[...blobs.values()].reduce((a,b)=>a+b,0);});if(usage+incoming>MAX_CACHE_BYTES)throw Error('O piloto chegou ao teto local de 512 MB. Exporte/preserve seus projetos; nenhum arquivo será apagado automaticamente.');const e=await navigator.storage?.estimate?.();if(e?.quota&&e.usage!==undefined&&e.quota-e.usage<incoming*2)throw Error('Espaço insuficiente neste dispositivo.');}
export async function saveRitmoExport(project:RitmoProject,blob:Blob,name:string){authorized(project);if(!project.revision)throw Error('Salve o projeto antes de exportar.');const revision=project.revision;await checkRitmoCapacity(project,blob.size);return transaction(['projects','exports'],'readwrite',async t=>{const current=await req(t.objectStore('projects').get(projectKey(project,project.id))) as RitmoProject;if(current.revision!==project.revision)throw Error('A revisão mudou durante a exportação. O vídeo não será marcado como atual.');const item:RitmoExport={key:projectKey(project,project.id)+':'+revision,projectId:project.id,revision,blob,name,createdAt:Date.now()};await req(t.objectStore('exports').put(item));return item;});}
export async function readRitmoExport(scope:RitmoScope,id:string,revision:string){authorized(scope);if(!/^[a-f0-9]{64}$/.test(revision))throw Error('Revisão inválida.');return transaction(['exports'],'readonly',async t=>{const e=await req(t.objectStore('exports').get(projectKey(scope,id)+':'+revision)) as RitmoExport|undefined;if(!e)throw Error('Nenhuma exportação pronta para esta revisão neste dispositivo.');return e;});}
export async function markRitmoModel(project:RitmoProject){authorized(project);return transaction(['projects'],'readwrite',async t=>{const key=projectKey(project,project.id),store=t.objectStore('projects');const p=await req(store.get(key)) as RitmoProject;assertBase(p.revision,project.revision,project.revision||'');const next={...p,kind:'model' as const};await req(store.put({...next,key}));return next;});}

export type RitmoFolder=RitmoScope&{id:string;name:string};
export const RITMO_DEFAULT_FOLDERS=[{id:'demonstracao',name:'demonstração'},{id:'projetos',name:'meus projetos'}];
export function ritmoProjectFolder(p:RitmoProject){return p.folderId||(p.id.startsWith('ace00002-')||p.name.toLowerCase().startsWith('zigão')?'zigao':p.id.startsWith('ace00001-')?'demonstracao':'projetos');}
export async function listRitmoFolders(scope:RitmoScope){authorized(scope);const prefix=scopeKey(scope)+':',projects=await listRitmoProjects(scope),defaults=[...RITMO_DEFAULT_FOLDERS];if(projects.some(p=>ritmoProjectFolder(p)==='zigao'))defaults.unshift({id:'zigao',name:'Zigão'});return transaction(['folders'],'readonly',async t=>[...defaults.map(f=>({...scope,...f})),...(await req(t.objectStore('folders').getAll()) as (RitmoFolder&{key:string})[]).filter(f=>f.key.startsWith(prefix))]);}
export async function createRitmoFolder(scope:RitmoScope,name:string){authorized(scope);if(!name.trim()||name.length>60)throw Error('Dê um nome à pasta.');const folder={...scope,id:crypto.randomUUID(),name:name.trim()};await transaction(['folders'],'readwrite',async t=>{await req(t.objectStore('folders').add({...folder,key:scopeKey(scope)+':'+folder.id}));});return folder;}

export async function ensureRitmoWork(scope:RitmoScope,blob:Blob){
 authorized(scope);validateSize(blob.size,MAX_PROJECT_BYTES);await checkRitmoCapacity(scope,blob.size);
 const id='ace00003-0000-4000-8000-000000000001',key=projectKey(scope,id),revision=await blobHash(blob);
 return transaction(['projects','revisions'],'readwrite',async t=>{
  const store=t.objectStore('projects'),existing=await req(store.get(key)) as RitmoProject|undefined;if(existing)return existing;
  const p:RitmoProject={...scope,id,name:'vídeo sem título',kind:'project',folderId:'projetos',revision,updatedAt:Date.now(),assets:[],engine:RITMO_ENGINE};
  await req(store.add({...p,key}));await req(t.objectStore('revisions').add({key:key+':'+revision,projectId:id,revision,blob,assets:[],createdAt:p.updatedAt} satisfies RitmoRevision));return p;
 });
}
