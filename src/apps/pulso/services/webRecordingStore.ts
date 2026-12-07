/** Same-origin, owner/context-scoped recovery. Never uploads or retries by itself. */
export type WebRecording = {id:string;ownerId:string;contextId:string;createdAt:number;status:'recording'|'captured'|'failed'|'transcribed';chunks:Blob[];mime:string;transcript?:string};
const DB='pulso-web-recordings-v1', STORE='recordings';
async function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transaction<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=run(tx.objectStore(STORE));tx.oncomplete=()=>{db.close();resolve(r.result);};tx.onerror=()=>{db.close();reject(tx.error);};});}
export async function readWebRecording(id:string){return transaction<WebRecording|undefined>('readonly',store=>store.get(id));}
export async function saveWebRecording(record:WebRecording){await transaction('readwrite',store=>store.put(record));if(record.status!=='recording')window.dispatchEvent(new Event('pulso:web-recording-change'));}
export async function updateWebRecording(id:string,changes:Partial<WebRecording>){const record=await readWebRecording(id);if(record)await saveWebRecording({...record,...changes,id:record.id});}
export async function listWebRecordings(ownerId:string,contextId:string){return (await transaction<WebRecording[]>('readonly',store=>store.getAll())).filter(r=>r.ownerId===ownerId&&r.contextId===contextId&&r.chunks.some(c=>c.size>0)&&r.status!=='transcribed').sort((a,b)=>b.createdAt-a.createdAt);}
export async function discardWebRecording(id:string){await transaction('readwrite',store=>store.delete(id));window.dispatchEvent(new Event('pulso:web-recording-change'));}
