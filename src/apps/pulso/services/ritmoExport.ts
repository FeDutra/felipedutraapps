import {ref,uploadBytes} from 'firebase/storage';
import {storage} from '../../../shared/lib/firebase/client';
import {authService} from '../../../shared/services/authService';
import {blobHash,type RitmoProject} from '../lib/ritmo';
import {checkRitmoExport,RITMO_EXPORT_CHUNK,ritmoRenderPrompt,type RenderFile,type RitmoRenderManifest} from '../lib/ritmoExport';
// Content-addressed snapshots in the existing authenticated attachment channel.
// No new endpoint, download token in the prompt, provider credential or daemon.
export async function prepareRitmoExport(p:RitmoProject,project:Blob,onStatus:(s:string)=>void){
 await checkRitmoExport(p,project);
 const checkAccount=()=>{if(authService.getCurrentUser()?.uid!==p.ownerId)throw Error('a conta mudou · exportação interrompida');};
 checkAccount();
 const prefix=`pulso/chats/${p.contextId}/attachments/`;
 if(!p.contextId||/[\\/\x00-\x1f]/.test(p.contextId))throw Error('contexto inválido');
 const owner=encodeURIComponent(p.ownerId),base=`${owner}_ritmo_${p.id}_${p.revision}`;
 let count=0;
 async function upload(name:string,blob:Blob):Promise<RenderFile>{
  const sha256=await blobHash(blob),parts=[];
  for(let offset=0;offset<blob.size;offset+=RITMO_EXPORT_CHUNK){
   checkAccount();const part=blob.slice(offset,offset+RITMO_EXPORT_CHUNK),hash=await blobHash(part),object=prefix+base+'_'+hash;
   onStatus('preparando exportação · parte '+(++count));
   await uploadBytes(ref(storage,object),part,{contentType:'application/octet-stream',customMetadata:{owner:p.ownerId,context:p.contextId,revision:p.revision!,sha256:hash}});
   parts.push({ref:object,bytes:part.size,sha256:hash});
  }
  return {name,bytes:blob.size,sha256,parts};
 }
 const manifest:RitmoRenderManifest={schema:'pulso.ritmo.render.v1',ownerId:p.ownerId,contextId:p.contextId,projectId:p.id,revision:p.revision!,name:p.name,project:await upload('project.fcproj',project),media:[]};
 for(const asset of p.assets)manifest.media.push(await upload(asset.name,asset.blob));
 checkAccount();const manifestRef=prefix+base+'_manifest.json';
 await uploadBytes(ref(storage,manifestRef),new Blob([JSON.stringify(manifest)],{type:'application/json'}),{contentType:'application/json',customMetadata:{owner:p.ownerId,context:p.contextId,revision:p.revision!}});
 checkAccount();return {manifest,manifestRef,prompt:ritmoRenderPrompt(manifest,manifestRef)};
}
