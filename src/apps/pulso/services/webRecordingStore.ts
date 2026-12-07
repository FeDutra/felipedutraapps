/** Same-origin owner/context-scoped recovery. No automatic upload, retry or send. */
export type WebRecording = {id:string;ownerId:string;contextId:string;createdAt:number;status:'recording'|'captured'|'failed'|'transcribed';chunks:Blob[];mime:string;transcript?:string};
const DB='pulso-web-recordings-v1', STORE='recordings';
async function database():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    const timeout=window.setTimeout(()=>reject(new Error('audio_storage_timeout')),2500);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
    request.onsuccess=()=>{clearTimeout(timeout);resolve(request.result);};
    request.onerror=()=>{clearTimeout(timeout);reject(request.error);};
    request.onblocked=()=>{clearTimeout(timeout);reject(new Error('audio_storage_blocked'));};
  });
}
async function transaction<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode),request=run(tx.objectStore(STORE));
    const timeout=window.setTimeout(()=>{tx.abort();reject(new Error('audio_storage_timeout'));},2500);
    tx.oncomplete=()=>{clearTimeout(timeout);db.close();resolve(request.result);};
    tx.onerror=tx.onabort=()=>{clearTimeout(timeout);db.close();reject(tx.error||new Error('audio_storage_failed'));};
  });
}
const changed=()=>window.dispatchEvent(new Event('pulso:web-recording-change'));
export async function readWebRecording(id:string){return transaction<WebRecording|undefined>('readonly',store=>store.get(id));}
export async function saveWebRecording(record:WebRecording){await transaction('readwrite',store=>store.put(record));if(record.status!=='recording')changed();}
export async function updateWebRecording(id:string,changes:Partial<WebRecording>){const record=await readWebRecording(id);if(record)await saveWebRecording({...record,...changes,id:record.id});}
export async function listWebRecordings(ownerId:string,contextId:string){return (await transaction<WebRecording[]>('readonly',store=>store.getAll())).filter(r=>r.ownerId===ownerId&&r.contextId===contextId&&r.chunks.some(c=>c.size>0)&&r.status!=='transcribed').sort((a,b)=>b.createdAt-a.createdAt);}
export async function discardWebRecording(id:string){await transaction('readwrite',store=>store.delete(id));changed();}
