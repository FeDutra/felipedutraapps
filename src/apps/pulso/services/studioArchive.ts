import{ref,uploadBytes}from'firebase/storage';
import{doc,runTransaction}from'firebase/firestore';
import{storage,db}from'../../../shared/lib/firebase/client';
import{authService}from'../../../shared/services/authService';
export const studioArcaCollection='workspaces/felipe_dutra/pulso_studio_arca';
export const studioArcaId=(owner:string,context:string)=>encodeURIComponent(JSON.stringify([owner,context]));
export async function archiveStudioFiles({ownerId,contextId,projectId,revision,engine,files}:{ownerId:string;contextId:string;projectId:string;revision:string;engine:string;files:{name:string;mime:string;sha256:string;blob:Blob}[]}){
 const user=await authService.ensurePulsoAuthReady();if(user.uid!==ownerId)throw Error('conta mudou antes de arquivar');const records:{name:string;path:string;sha256:string;mime:string;bytes:number;engine:string;projectId:string;revision:string;at:number}[]=[];for(const file of files){const name=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`pulso/chats/${contextId}/attachments/${user.uid}_${engine}_${projectId}_${revision}_${file.sha256.slice(0,12)}_${name}`;await uploadBytes(ref(storage,path),file.blob,{contentType:file.mime,customMetadata:{owner:user.uid,context:contextId,projectId,revision,engine,sha256:file.sha256}});records.push({name:file.name,path,sha256:file.sha256,mime:file.mime,bytes:file.blob.size,engine,projectId,revision,at:Date.now()});}
 const target=doc(db,studioArcaCollection,studioArcaId(user.uid,contextId));await runTransaction(db,async tx=>{const old=await tx.get(target);const items=old.exists()&&Array.isArray(old.data().files)?old.data().files:[];const paths=new Set(records.map(x=>x.path));tx.set(target,{owner:user.uid,contextId,updatedAt:Date.now(),files:[...items.filter((x:{path:string})=>!paths.has(x.path)),...records].slice(-128)});});return records;
}
