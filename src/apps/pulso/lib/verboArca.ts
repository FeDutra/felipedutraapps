import {doc,getDocFromServer,runTransaction,onSnapshot} from 'firebase/firestore';
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage';
import {db,storage} from '../../../shared/lib/firebase/client';
import {connectPersonalVerboArca} from './personalVerboArca';
import {getClientProfile} from './clientProfiles';
import {workbenchFetch} from '../services/workbenchTransport';
import {parseVerbo,type VerboBook} from './verbo';

export function verboArcaId(owner:string,context:string){return encodeURIComponent(JSON.stringify([owner,context]));}
export const verboArcaCollection='workspaces/felipe_dutra/pulso_verbo_arca';
export function reconcileVerbo(local:VerboBook,remote:VerboBook|null,synced:string|null){
 if(!remote)return local;
 if(local.stamp===remote.stamp)return local;
 if(!local.projects.length)return remote;
 if(remote.stamp===synced)return local;
 if(local.stamp===synced)return remote;
 throw Error('há alterações locais e na ARCA · nenhuma cópia foi substituída');
}
const uploaded=new Map<string,string>();
export async function portableVerbo(book:VerboBook,scope:string,owner:string,context:string){
 const copy=structuredClone(book);
 let media:IDBDatabase|undefined;
 try{
 const found=new Set<string>();function scan(value:unknown){if(!value||typeof value!=='object')return;for(const [key,item]of Object.entries(value)){if(key==='url'&&typeof item==='string'&&item.startsWith('verbo-media:')){const id=item.slice(12);if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('referência de mídia inválida');found.add(id);}else scan(item);}}scan(copy);const ids=[...found];
 if(ids.length)media=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pulso-verbo-media',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const urls=new Map<string,string>();
 for(const id of ids){const cache=scope+':'+id;let url=uploaded.get(cache);if(!url){const file=await new Promise<Blob|undefined>((resolve,reject)=>{const r=media!.transaction('files').objectStore('files').get(cache);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(!file)throw Error('mídia local ausente · sincronização pendente');const target=ref(storage,`pulso/chats/${context}/attachments/${owner}_verbo_${id}`);await uploadBytes(target,file,{contentType:file.type||'application/octet-stream',customMetadata:{owner,context,source:'verbo'}});url=await getDownloadURL(target);uploaded.set(cache,url);}urls.set('verbo-media:'+id,url);}
 return parseVerbo(JSON.stringify(copy,(_k,v)=>{if(typeof v!=='string')return v;if(urls.has(v))return urls.get(v);let text=v;for(const [source,target]of urls)text=text.replaceAll(']('+source,']('+target);return text;}));
 }finally{media?.close();}
}
export async function personalVerboRequest(input:Record<string,unknown>):Promise<{owner:string;contextId:string;book:VerboBook;stamp:string}>{
 const response=await workbenchFetch('/api/pulso/verbo-documents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'ARCA pessoal indisponível'),{status:response.status});
 if(input.action==='read')data.book=parseVerbo(JSON.stringify(data.book));
 return data;
}
export async function connectVerboArca({owner,actorId=owner,context,scope,local,onRemote,onStatus,personalRemote}:{owner:string;actorId?:string;context:string;scope:string;local:VerboBook;onRemote:(book:VerboBook)=>void;onStatus:(text:string)=>void;personalRemote?:VerboBook}){
 if(getClientProfile().kind==='personal'){
  const read=personalRemote?{owner,contextId:context,book:personalRemote}:await personalVerboRequest({action:'read',contextId:context});
  if(read.owner!==owner||read.contextId!==context)throw Error('titularidade do acervo não confirmada');
  return connectPersonalVerboArca({owner,actorId,context,scope,local,remote:read.book.stamp?read.book:null,request:personalVerboRequest,reconcile:reconcileVerbo,normalize:book=>portableVerbo(book,scope,owner,context),onRemote,onStatus});
 }

 const target=doc(db,verboArcaCollection,verboArcaId(owner,context));
 let bootTimer:ReturnType<typeof setTimeout>|undefined;
 const snapshot=await Promise.race([getDocFromServer(target),new Promise<never>((_,reject)=>{bootTimer=setTimeout(()=>reject(Error('ARCA sem resposta')),10000);})]).finally(()=>clearTimeout(bootTimer));
 const remote=snapshot.exists()?parseVerbo(snapshot.data().book):null;
 const marker=localStorage.getItem(scope+':arca-stamp');
 const initial=reconcileVerbo(local,remote,marker);
 let base=remote?.stamp||'',desired=initial,stopped=false,timer:ReturnType<typeof setTimeout>|undefined,running=false,conflict=false;
 function mark(stamp:string){localStorage.setItem(scope+':arca-stamp',stamp);}
 if(remote&&initial.stamp===remote.stamp){mark(initial.stamp);onStatus('salvo na ARCA');}
 async function flush(){if(stopped||running||conflict||!desired.stamp||desired.stamp===base)return;running=true;const writing=desired;onStatus('sincronizando com a ARCA…');try{
 const normalized=await portableVerbo(writing,scope,owner,context);const payload=JSON.stringify(normalized);if(new TextEncoder().encode(payload).length>850000)throw Error('acervo excede o limite de sincronização · cópia local preservada');
 if(stopped)return;
 await runTransaction(db,async tx=>{const latest=await tx.get(target);const stamp=latest.exists()?parseVerbo(latest.data().book).stamp:'';if(stamp!==base){conflict=true;throw Error('ARCA alterada em outra janela · cópia local preservada');}tx.set(target,{schema:1,owner,context,book:payload,stamp:writing.stamp,updatedAt:Date.now()});});
 base=writing.stamp;mark(base);onStatus(desired.stamp===base?'salvo na ARCA':'alterações locais · sincronização pendente');
 }catch(e){onStatus(String(e instanceof Error?e.message:e));}finally{running=false;if(!stopped&&desired.stamp!==writing.stamp)timer=setTimeout(()=>void flush(),700);}}
 const unsubscribe=onSnapshot(target,snap=>{if(stopped||running||!snap.exists()||snap.metadata.hasPendingWrites||snap.metadata.fromCache)return;try{const incoming=parseVerbo(snap.data().book);if(incoming.stamp===base)return;if(desired.stamp!==base){conflict=true;onStatus('conflito com a ARCA · cópia local preservada');return;}onRemote(incoming);base=incoming.stamp;desired=incoming;mark(base);onStatus('salvo na ARCA');}catch{conflict=true;onStatus('não foi possível ler a ARCA · cópia local preservada');}},()=>onStatus('ARCA indisponível · salvo neste navegador'));
 const retry=()=>void flush();window.addEventListener('online',retry);
 return {initial,flush,push(next:VerboBook){desired=next;if(timer)clearTimeout(timer);timer=setTimeout(()=>void flush(),900);},dispose(){stopped=true;if(timer)clearTimeout(timer);unsubscribe();window.removeEventListener('online',retry);}};
}
export type VerboArcaConnection=Awaited<ReturnType<typeof connectVerboArca>>;
