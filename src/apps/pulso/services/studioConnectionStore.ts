export type StudioConnectionScope={ownerId:string;contextId:string};
export type StudioConnectionProfile={provider:string;account:string;auth:string;secretRef:string;state:'awaiting_verification';updatedAt:string};
const key=(s:StudioConnectionScope)=>JSON.stringify([s.ownerId,s.contextId]);
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pulso-studio-connections-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('profiles');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function readStudioConnections(scope:StudioConnectionScope):Promise<StudioConnectionProfile[]>{const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('profiles','readonly'),r=tx.objectStore('profiles').get(key(scope));r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});}finally{db.close();}}
export async function saveStudioConnection(scope:StudioConnectionScope,p:StudioConnectionProfile){
 if(!scope.ownerId||!scope.contextId||!p.account.trim()||p.account.length>160||!/^([A-Z][A-Z0-9_]{1,79})?$/.test(p.secretRef)||p.state!=='awaiting_verification')throw Error('use apenas nome da conta e referência protegida em CAIXA_ALTA; nunca cole a chave');
 const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles'),r=store.get(key(scope));r.onsuccess=()=>store.put([...(r.result||[]).filter((x:StudioConnectionProfile)=>x.provider!==p.provider),p],key(scope));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
