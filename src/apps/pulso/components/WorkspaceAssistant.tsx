'use client';
import React,{useEffect,useRef,useState} from 'react';
import {prepareWorkspaceReferences} from '../services/workspaceReferences';
import {Send,Sparkles} from 'lucide-react';
import {WorkspaceChatOnlyError,workspaceHash,parseWorkspaceResult,registerWorkspaceAssistant,type WorkspaceTarget,type WorkspaceEditRequest,type WorkspaceOperation,type WorkspaceQueue,type WorkspaceRead} from '../lib/workspaceEdits';
type Pending={request:WorkspaceEditRequest;queueId:string;state:'prepared'|'waiting'|'applying'|'applied'|'conflict'|'failed'|'answered';notice?:string;answer?:string};
export type WorkspaceAssistantProps={target:WorkspaceTarget;getSnapshot:()=>Promise<unknown>;capabilities:string[];getReferences?:()=>{name:string;blob:Blob}[];onApply:(operations:WorkspaceOperation[])=>Promise<void>;onQueue:WorkspaceQueue;onRead:WorkspaceRead;disabled?:boolean};
export function WorkspaceAssistant(props:WorkspaceAssistantProps){
 const ref=useRef(props);useEffect(()=>{ref.current=props;});
 const key='pulso:workspace-ai:'+JSON.stringify(props.target).replace(/,"revision":"[^"]*"/,'');
 const [text,setText]=useState(''),[pending,setPending]=useState<Pending|null>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const lock=useRef(false),alive=useRef(true);
 function store(value:Pending){localStorage.setItem(key,JSON.stringify(value));if(alive.current)setPending(value);}
 useEffect(()=>{alive.current=true;try{const draft=localStorage.getItem(key+':draft')||'';queueMicrotask(()=>{if(alive.current)setText(draft);});queueMicrotask(()=>{if(alive.current){setPending(null);setNotice('');}});const value=localStorage.getItem(key);if(value){const p=JSON.parse(value) as Pending;if(p.state==='applying'){p.state='conflict';p.notice='aplicação interrompida · confira a versão; não repetiremos o efeito';localStorage.setItem(key,JSON.stringify(p));}queueMicrotask(()=>{if(alive.current)setPending(p);});}}catch{queueMicrotask(()=>setNotice('não foi possível recuperar o pedido local'));}return()=>{alive.current=false;};},[key]);
 useEffect(()=>{
  if(!pending||!['prepared','waiting'].includes(pending.state))return;let active=true,running=false;
  async function check(){if(running||lock.current)return;running=true;let stage='read';try{const p=ref.current;const response=await p.onRead(pending!.queueId);stage='result';if(!active)return;setNotice('');if(['error','failed','cancelled','timeout','not_found'].includes(response.status)){store({...pending!,state:'failed',notice:'pedido terminou sem aplicação · veja a resposta na conversa'});return;}if(!['completed','success','done'].includes(response.status))return;
   const answer=response.text.replace(/<pulso-edit>[\s\S]*?<\/pulso-edit>/g,'').replace(/<pulso-task>[\s\S]*?<\/pulso-task>/g,'').replace(/<pulso-doc[^>]*>[\s\S]*?<\/pulso-doc>/g,'documento disponível na conversa do projeto').trim().slice(0,2400);const result=parseWorkspaceResult(response.text,pending!.request);if(!result){store({...pending!,state:'answered',answer,notice:'resposta recebida sem alteração do editor · disponível na conversa'});return;}
   if(p.disabled)return;
   lock.current=true;const hash=await workspaceHash(await p.getSnapshot());if(!active)return;
   if(JSON.stringify(p.target)!==JSON.stringify(pending!.request.target)||hash!==pending!.request.snapshotHash){store({...pending!,state:'conflict',notice:'a mesa mudou depois do pedido · resultado preservado, sem sobrescrever sua edição'});return;}
   localStorage.setItem(key,JSON.stringify({...pending!,state:'applying'}));await p.onApply(result.operations);store({...pending!,state:'applied',answer,notice:'alteração aplicada e versão salva na mesa'});
  }catch(e){if(active){if(stage==='read')setNotice('consulta temporariamente indisponível · pedido preservado, nova consulta automática');else store({...pending!,state:'failed',notice:e instanceof Error?e.message:String(e)});}}finally{running=false;lock.current=false;}}
  void check();const timer=setInterval(()=>void check(),2500);return()=>{active=false;clearInterval(timer);};
 },[pending,JSON.stringify(props.target)]); // eslint-disable-line react-hooks/exhaustive-deps
 async function send(instruction:string){if(!instruction.trim())return;if(lock.current||ref.current.disabled||pending&&['prepared','waiting','applying'].includes(pending.state))throw new WorkspaceChatOnlyError();lock.current=true;setBusy(true);setNotice('');try{
  const p=ref.current,snapshot=await p.getSnapshot();const request:WorkspaceEditRequest={schema:'pulso.workspace-edit.v1',id:'edit_'+crypto.randomUUID(),target:p.target,snapshot,snapshotHash:await workspaceHash(snapshot),instruction:instruction.trim(),capabilities:p.capabilities};
  store({request,queueId:request.id,state:'prepared',notice:'envio ainda não confirmado · consultar antes de repetir'});
  if(p.getReferences){request.references=await prepareWorkspaceReferences(request,p.getReferences());if(await workspaceHash(await p.getSnapshot())!==request.snapshotHash)throw Error('a mesa mudou durante o preparo das referências · pedido não enviado');}
  const queueId=await p.onQueue(request);store({request,queueId,state:'waiting',notice:'pedido registrado · você pode continuar; mudanças serão conferidas antes de aplicar'});if(alive.current)setText(current=>current.trim()===instruction.trim()?'':current);if(localStorage.getItem(key+':draft')?.trim()===instruction.trim())localStorage.removeItem(key+':draft');return queueId;
 }catch(e){if(alive.current)setNotice(e instanceof Error?e.message:String(e));throw e;}finally{lock.current=false;if(alive.current)setBusy(false);}}
 useEffect(()=>registerWorkspaceAssistant(props.target.app,props.target.contextId,send));
 async function submit(e:React.FormEvent){e.preventDefault();try{await send(text);}catch{/* text remains in the bench and source composer */}}
 const waiting=!!pending&&['prepared','waiting','applying'].includes(pending.state);
 return <section data-assistant-idle={!notice&&!pending?.notice&&!pending?.answer&&!pending} aria-label={'assistente da mesa '+props.target.app.toUpperCase()} className="shrink-0 px-5 py-3 bg-white/[.015] backdrop-blur-xl">
 <form hidden aria-hidden="true" onSubmit={e=>void submit(e)} className="hidden"><Sparkles size={15} className="opacity-40 shrink-0 mb-2"/><textarea aria-label="pedido para esta mesa" rows={2} maxLength={6000} value={text} onChange={e=>{setText(e.target.value);try{localStorage.setItem(key+':draft',e.target.value);}catch{setNotice('texto apenas em memória · mantenha a mesa aberta');}}} placeholder="peça uma alteração neste trabalho…" className="normal-case min-w-0 flex-1 resize-none bg-transparent text-xs outline-none placeholder:text-white/30"/><button aria-label="enviar pedido para esta mesa" className="production-control" disabled={busy||waiting||props.disabled||!text.trim()}><Send size={15}/></button></form>
 <p role="status" className="normal-case text-[10px] text-white/45 pt-2">{notice||pending?.notice||'pedido ligado ao projeto e ao estado atual · geração independente do editor'}</p>
 {pending?.answer&&<p className="normal-case text-xs text-white/65 whitespace-pre-wrap max-h-28 overflow-auto pt-3">{pending.answer}</p>}
 {pending?.state==='prepared'&&<button className="production-control" onClick={()=>store({...pending,state:'waiting',notice:'consultando o mesmo pedido · sem reenviar'})}>conferir envio</button>}
 </section>;
}
