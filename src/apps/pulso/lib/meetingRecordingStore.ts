export type DurableMeetingChunk={
 key:string;sessionId:string;contextId:string;index:number;blob:Blob;mimeType:string;sizeBytes:number;
 state:'captured'|'uploading'|'uploaded'|'failed';url?:string;createdAt:number;updatedAt:number;error?:string;
};

const DB_NAME='pulso-meeting-recordings';
const STORE='chunks';
const VERSION=1;

const openDb=()=>new Promise<IDBDatabase>((resolve,reject)=>{
 if(typeof indexedDB==='undefined'){reject(new Error('indexeddb_unavailable'));return;}
 const request=indexedDB.open(DB_NAME,VERSION);
 request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'key'});store.createIndex('contextId','contextId');store.createIndex('state','state');}};
 request.onsuccess=()=>resolve(request.result);
 request.onerror=()=>reject(request.error||new Error('indexeddb_open_failed'));
});

const transaction=<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore,done:(value:T)=>void,fail:(error:unknown)=>void)=>void)=>openDb().then(db=>new Promise<T>((resolve,reject)=>{
 const tx=db.transaction(STORE,mode);const store=tx.objectStore(STORE);let value:T;let settled=false;
 const done=(next:T)=>{value=next;settled=true;};const fail=(error:unknown)=>{settled=true;reject(error);};
 run(store,done,fail);tx.oncomplete=()=>{db.close();if(settled)resolve(value);};tx.onerror=()=>{db.close();reject(tx.error||new Error('indexeddb_transaction_failed'));};tx.onabort=tx.onerror;
}));

export const meetingChunkKey=(sessionId:string,index:number)=>`${sessionId}:${index}`;
export const persistMeetingChunk=(chunk:DurableMeetingChunk)=>transaction<void>('readwrite',(store,done,fail)=>{const request=store.put(chunk);request.onsuccess=()=>done();request.onerror=()=>fail(request.error);});
export const updateMeetingChunk=async(key:string,patch:Partial<DurableMeetingChunk>)=>transaction<void>('readwrite',(store,done,fail)=>{const get=store.get(key);get.onerror=()=>fail(get.error);get.onsuccess=()=>{if(!get.result){done();return;}const put=store.put({...get.result,...patch,updatedAt:Date.now()});put.onsuccess=()=>done();put.onerror=()=>fail(put.error);};});
export const listRecoverableMeetingChunks=(contextId:string)=>transaction<DurableMeetingChunk[]>('readonly',(store,done,fail)=>{const request=store.index('contextId').getAll(contextId);request.onsuccess=()=>done((request.result as DurableMeetingChunk[]).filter(item=>item.state!=='uploaded').sort((a,b)=>a.createdAt-b.createdAt||a.index-b.index));request.onerror=()=>fail(request.error);});
