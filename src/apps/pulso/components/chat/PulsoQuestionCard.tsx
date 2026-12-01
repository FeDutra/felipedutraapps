'use client';
import React from 'react';
import {answerQuestion,watchQuestion,type PulsoQuestion} from '../../services/questionReplies';
export function PulsoQuestionCard({id,contextId}:{id:string;contextId:string}) {
 const [question,setQuestion]=React.useState<PulsoQuestion|null>(null),[answers,setAnswers]=React.useState<string[]>([]),[custom,setCustom]=React.useState(false),[sending,setSending]=React.useState(false),[error,setError]=React.useState(''),[expired,setExpired]=React.useState(false);
 const lock=React.useRef(false);
 React.useEffect(()=>{return watchQuestion(id,contextId,setQuestion,()=>setError('não foi possível consultar esta pergunta'));},[id,contextId]);
 React.useEffect(()=>{if(!question)return;const remaining=question.expiresAtMs-Date.now();const timer=setTimeout(()=>setExpired(true),Math.max(0,Math.min(remaining,2147483647)));return()=>clearTimeout(timer);},[question]);
 async function submit(values:string[]){if(lock.current)return;lock.current=true;setSending(true);setError('');try{await answerQuestion(id,contextId,values);}catch(e){setError(e instanceof Error?e.message:'não foi possível enviar');}finally{lock.current=false;setSending(false);}}
 if(!question)return <p className="text-xs text-white/50" role="status">{error||'carregando opções…'}</p>;
 const closed=question.status!=='pending'||expired,labels:Record<string,string>={answered:'resposta recebida',submitted:'resposta enviada · aguardando Lótus',superseded:'conversa continuada no chat',cancelled:'pergunta encerrada',expired:'pergunta expirada'};
 if(closed)return <details data-question-id={id} className="py-2 text-xs text-white/55"><summary className="cursor-pointer">{(expired&&question.status==='pending'?'pergunta expirada':labels[question.status])||'pergunta encerrada'} · ver histórico</summary>{question.questions.map(q=><p key={q.id} className="mt-3">{q.title}</p>)}{question.answers?.map((a,i)=><p key={i} className="mt-2">{a}</p>)}</details>;
 return <section data-question-id={id} aria-label="opções de resposta" className="max-w-full rounded-xl border border-white/10 bg-white/[0.025] p-3 backdrop-blur-xl">
  <>
   {question.questions.map((q,index)=><fieldset key={q.id} className="mb-3 min-w-0"><legend className="mb-2 text-sm text-white/90">{q.title}</legend><div className="flex flex-wrap gap-2">{q.options.map(option=><button type="button" key={option} disabled={sending} aria-pressed={answers[index]===option} onClick={()=>{const next=question.questions.map((_,i)=>i===index?option:answers[i]||'');setAnswers(next);if(question.questions.length===1)void submit(next);}} className="max-w-full whitespace-normal break-words rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-left text-sm transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 disabled:opacity-50 aria-pressed:bg-white/15">{option}</button>)}</div>{(custom||q.options.length===0)&&<textarea aria-label={`outra resposta: ${q.title}`} value={answers[index]||''} maxLength={6000} disabled={sending} onChange={e=>setAnswers(question.questions.map((_,i)=>i===index?e.target.value:answers[i]||''))} className="mt-2 w-full rounded-lg border border-white/15 bg-transparent p-2 text-sm" rows={2}/>}</fieldset>)}
   {!custom&&question.questions.some(q=>q.options.length>0)&&<button type="button" onClick={()=>setCustom(true)} disabled={sending} className="text-xs text-white/60 underline underline-offset-4">escrever outra resposta</button>}
   {(custom||question.questions.length>1||question.questions.some(q=>q.options.length===0))&&<button type="button" disabled={sending||question.questions.some((_,i)=>!answers[i]?.trim())} onClick={()=>void submit(answers)} className="ml-3 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm disabled:opacity-40">{sending?'enviando…':'enviar resposta'}</button>}
   {sending&&<p role="status" className="mt-2 text-xs text-white/60">enviando resposta…</p>}
  </>
  {error&&<p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
 </section>;
}
