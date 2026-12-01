// Local media belongs to the same owner/context as the document. No network upload.
export async function verboMediaStore(scope:string){
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pulso-verbo-media',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const urls=new Map<string,string>();
 async function read(id:string){if(urls.has(id))return urls.get(id)!;const file=await new Promise<Blob|undefined>((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(scope+':'+id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(!file)throw Error('mídia local não encontrada');const url=URL.createObjectURL(file);urls.set(id,url);return url;}
 return {async upload(file:File){if(file.size>32*1024*1024)throw Error('limite local por arquivo: 32 MB');const id=crypto.randomUUID();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,scope+':'+id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});return read(id);},
 async hydrate<T>(blocks:T):Promise<T>{const copy=structuredClone(blocks);async function walk(value:unknown):Promise<void>{if(!value||typeof value!=='object')return;for(const [k,v]of Object.entries(value)){if(k==='url'&&typeof v==='string'&&v.startsWith('verbo-media:'))(value as Record<string,unknown>)[k]=await read(v.slice(12));else await walk(v);}}await walk(copy);return copy;},
 canonical<T>(blocks:T):T{const byUrl=new Map([...urls].map(([id,url])=>[url,'verbo-media:'+id]));return JSON.parse(JSON.stringify(blocks,(k,v)=>k==='url'&&typeof v==='string'?byUrl.get(v)||v:v));},
 dispose(){for(const url of urls.values())URL.revokeObjectURL(url);db.close();}};
}
export type VerboMediaStore=Awaited<ReturnType<typeof verboMediaStore>>;
