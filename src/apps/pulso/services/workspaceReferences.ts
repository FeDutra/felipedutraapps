import {ref,uploadBytes} from 'firebase/storage';
import {storage} from '../../../shared/lib/firebase/client';
import {authService} from '../../../shared/services/authService';
import {blobHash} from '../lib/ritmo';
import type {WorkspaceEditRequest} from '../lib/workspaceEdits';
export type WorkspaceReference={name:string;mime:string;bytes:number;sha256:string;parts:{ref:string;bytes:number;sha256:string}[]};
export async function prepareWorkspaceReferences(request:WorkspaceEditRequest,files:{name:string;blob:Blob}[]):Promise<WorkspaceReference[]>{
 if(files.reduce((n,f)=>n+f.blob.size,0)>128*1024*1024)throw Error('referências acima de 128 MiB · use um recorte para este pedido');
 const {target}=request;if(!target.contextId||/[\\/\x00-\x1f]/.test(target.contextId)||!/^edit_[a-f0-9-]{36}$/.test(request.id))throw Error('escopo de referência inválido');
 const check=()=>{if(authService.getCurrentUser()?.uid!==target.ownerId)throw Error('conta mudou · referências interrompidas');};check();
 const prefix=`pulso/chats/${target.contextId}/attachments/${encodeURIComponent(target.ownerId)}_workspace_${request.id}_`;
 const result:WorkspaceReference[]=[];for(const f of files){const sha256=await blobHash(f.blob),parts=[];for(let i=0;i<f.blob.size;i+=8*1024*1024){check();const part=f.blob.slice(i,i+8*1024*1024),hash=await blobHash(part),object=prefix+hash;await uploadBytes(ref(storage,object),part,{contentType:'application/octet-stream',customMetadata:{owner:target.ownerId,context:target.contextId,project:target.projectId,revision:target.revision,sha256:hash}});parts.push({ref:object,bytes:part.size,sha256:hash});}result.push({name:f.name,mime:f.blob.type,bytes:f.blob.size,sha256,parts});}check();return result;
}
