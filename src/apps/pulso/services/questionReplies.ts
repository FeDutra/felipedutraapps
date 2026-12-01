import {doc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {db} from '@/shared/lib/firebase/client';
import {authService} from '@/shared/services/authService';
import {firestorePaths} from './firestorePaths';
export interface PulsoQuestion {
 id:string; version:1; contextId:string; sessionKey:string; sourceId:string; originRequestId:string;
 areaId?:string;chatId?:string;status:string;createdAtMs:number;expiresAtMs:number;
 questions:Array<{id:string;title:string;options:string[]}>;answers?:string[];answerRequestId?:string;
}
export function watchQuestion(id:string,contextId:string,onValue:(q:PulsoQuestion|null)=>void,onError:()=>void) {
 if(!/^question_[a-f0-9]{32}$/.test(id)){onError();return()=>{};}
 return onSnapshot(doc(db,firestorePaths.request(id)),s=>{const q=s.data()?.question;onValue(q?.version===1&&q.id===id&&q.contextId===contextId?q:null);},onError);
}
export async function answerQuestion(id:string,contextId:string,answers:string[]) {
 const user=authService.getCurrentUser();
 if(!user||user.isAnonymous)throw Error('entre com sua conta para responder');
 if(!/^question_[a-f0-9]{32}$/.test(id))throw Error('pergunta indisponível');
 const ref=doc(db,firestorePaths.request(id)),requestId=`answer_${id}`,reply=doc(db,firestorePaths.request(requestId));
 await runTransaction(db,async tx=>{
  const [source,prior]=await Promise.all([tx.get(ref),tx.get(reply)]),q=source.data()?.question as PulsoQuestion|undefined;
  if(!q||q.version!==1||q.id!==id||q.contextId!==contextId||!q.sessionKey)throw Error('pergunta de outra conversa ou indisponível');
  if(prior.exists()) {if(prior.data().contextId!==contextId||JSON.stringify(q.answers)!==JSON.stringify(answers))throw Error('esta pergunta já recebeu outra resposta');return;}
  if(q.status!=='pending'||q.expiresAtMs<=Date.now())throw Error('esta pergunta já foi encerrada');
  if(answers.length!==q.questions.length||answers.some(a=>typeof a!=='string'||!a.trim()||a.length>6000))throw Error('responda todas as perguntas');
  const session=await tx.get(doc(db,firestorePaths.session(contextId)));
  if(session.exists()&&session.data().openclawSessionKey&&session.data().openclawSessionKey!==q.sessionKey)throw Error('a conversa mudou; peça uma nova pergunta');
  const input=q.questions.length===1?answers[0]:q.questions.map((x,i)=>`${x.title}\n${answers[i]}`).join('\n\n');
  tx.set(reply,{id:requestId,requestType:'conversation_command',status:'queued_for_openclaw',source:'pulso_live',origin:'lotus_live',mode:'text',originMode:'text',input,rawInput:input,requestedBy:user.email||user.uid,createdAt:serverTimestamp(),requestedAt:serverTimestamp(),updatedAt:serverTimestamp(),clientCreatedAtMs:Date.now(),conversationId:'conv_'+contextId,messageId:requestId,contextId,areaId:q.areaId||null,chatId:q.chatId||'default',openclawSessionKey:q.sessionKey,runtimeSessionKey:q.sessionKey,approvalMode:'allow_read_only',handoff:{target:'openclaw',mode:'proposal_only'},executionTarget:{mode:'auto'},archived:false,priority:'medium',context:{interface:'pulso',currentRoute:'/pulso/live',timezone:'America/Sao_Paulo',locale:'pt-BR',userName:'Fe',questionReply:{questionId:id}}});
  tx.update(ref,{'question.status':'submitted','question.answers':answers,'question.answerRequestId':requestId,'question.submittedAtMs':Date.now()});
 });
 return {requestId};
}
