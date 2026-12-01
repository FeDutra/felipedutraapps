import {workbenchFetch as fetch} from '@/apps/pulso/services/workbenchTransport';
import {doc,getDocFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {db} from '@/shared/lib/firebase/client';
import {authService} from '@/shared/services/authService';
import {firestorePaths} from './firestorePaths';
import {parseFormaCatalog,assertFormaRevision,formaRequestIdentity} from '../lib/formaWorkspace';
import type {RevisionRequest} from '../lib/miniappReview';
type SourceContext={contextId:string;areaId?:string;chatId?:string;openclawSessionKey?:string};
// Uses the existing canonical conversation queue, never a second job store or a browser write to the engine.
export async function queueFormaRevision(request:RevisionRequest,context:SourceContext){
 if(!db || process.env.NEXT_PUBLIC_PULSO_DATA_MODE!=='firestore')throw Error('queue_unavailable');
 const user=authService.getCurrentUser();
 if(!user || !context.openclawSessionKey)throw Error('conversation_not_ready');
 const id='forma_'+request.id, identity=formaRequestIdentity(request);
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(request.id))throw Error('invalid_revision');
 const ref=doc(db,firestorePaths.request(id));
 const previous=await getDocFromServer(ref);
 if(previous.exists()){
  const data=previous.data();
  if(data.contextId!==context.contextId||data.formaIdentity!==identity)throw Error('idempotency_conflict');
  return {id:request.id,requestId:id};
 }
 const isCanary=request.workspaceId==='pulso-lab'&&request.projectId==='execution-canary'&&request.artifactId==='execution-canary'&&request.engine?.projectId==='pulso-vps-adapter-canary';
 if(isCanary&&context.contextId!=='sistema_forma-teste-integral')throw Error('context_mismatch');
 const response=await fetch(isCanary?'/forma-test-source/':'/api/miniapps/forma',{cache:'no-store'});
 if(!response.ok)throw Error('source_unavailable');
 const catalog=parseFormaCatalog(await response.json());
 if(catalog.contextId!==context.contextId)throw Error('context_mismatch');
 const project=catalog.projects.find(p=>p.artifactId===request.artifactId);
 if(!project)throw Error('project_not_found');
 assertFormaRevision(request,project);
 const input='Pedido na área FORMA. Lótus coordena o encaminhamento ao ofício de design; não simular autoria ou execução. Verifique a versão canônica, use a skill opendesign-backstage e o executor PULSO/VPS documentado para o agente. Retorne versão/recibo e resultado visual à conversa de origem. MESA apenas expõe o resultado. Não publicar nem enviar externamente.\n'+JSON.stringify(request);
 await runTransaction(db,async transaction=>{
  const snapshot=await transaction.get(ref);
  if(snapshot.exists()){
   const existing=snapshot.data();
   if(existing.contextId!==context.contextId||existing.formaIdentity!==identity)throw Error('idempotency_conflict');
   return; // Never reset status, requeue or overwrite a worker result on retry.
  }
  transaction.set(ref,{
   id,requestType:'conversation_command',status:'queued_for_openclaw',source:'pulso_live',origin:'lotus_live',mode:'text',originMode:'text',
   input,rawInput:input,requestedBy:user.email||user.uid,createdAt:serverTimestamp(),requestedAt:serverTimestamp(),updatedAt:serverTimestamp(),clientCreatedAtMs:Date.now(),
   conversationId:'conv_'+context.contextId,messageId:id,contextId:context.contextId,areaId:context.areaId||null,chatId:context.chatId||'default',
   openclawSessionKey:context.openclawSessionKey,runtimeSessionKey:context.openclawSessionKey,approvalMode:'allow_read_only',
   handoff:{target:'openclaw',mode:'proposal_only'},executionTarget:{mode:'auto'},archived:false,priority:'medium',
   context:{interface:'pulso',currentRoute:'/pulso/live',timezone:'America/Sao_Paulo',locale:'pt-BR',formaRevision:request,specialistTarget:'designer'},
   formaIdentity:identity,formaRevision:request,
  });
 });
 return {id:request.id,requestId:id};
}
