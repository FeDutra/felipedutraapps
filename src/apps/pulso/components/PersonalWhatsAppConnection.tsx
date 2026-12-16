'use client';
import React,{useEffect,useRef,useState} from 'react';
import {workbenchFetch} from '../services/workbenchTransport';
import {getClientProfile} from '../lib/clientProfiles';
import {authService} from '@/shared/services/authService';
import {useClientProfiles} from './ClientProfiles';
type Status={profileId:'nati';authenticated:boolean;connected:boolean;syncActive:boolean;phase:string;phoneMasked:string|null;qr:{dataUrl:string;expiresAt:string}|null;error:string|null;readEnabled:boolean;sendEnabled:false};
type Chat={jid:string;name:string;unread:boolean;lastMessageAt?:string};
type Message={id:string;text:string;senderName:string;fromMe:boolean;timestamp?:string;mediaType?:string};
export function PersonalWhatsAppConnection({autoPrepare=false}:{autoPrepare?:boolean}={}){
 const {profile}=useClientProfiles();
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[chats,setChats]=useState<Chat[]>([]),[selected,setSelected]=useState<Chat|null>(null),[messages,setMessages]=useState<Message[]>([]);
 const alive=useRef(true),epoch=useRef(0),polling=useRef(false);
 useEffect(()=>{alive.current=true;epoch.current++;setStatus(null);setChats([]);setSelected(null);setMessages([]);setError('');return()=>{alive.current=false;epoch.current++;};},[profile.id]);
 async function request<T>(input:Record<string,unknown>):Promise<T>{
  const initial=getClientProfile().id,initialUid=authService.getCurrentUser()?.uid;if(initial!=='nati')throw Error('abra o perfil Nati para usar esta conexão');
  const response=await workbenchFetch('/api/pulso/personal-whatsapp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(25000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||'WhatsApp indisponível');if(getClientProfile().id!==initial||authService.getCurrentUser()?.uid!==initialUid)throw Error('o perfil mudou · reabra a conexão');return data;
 }
 useEffect(()=>{if(!autoPrepare)return;void perform(async()=>{const current=await request<Status>({action:'status'});if(!alive.current)return;setStatus(current);if(!current.authenticated&&!current.syncActive){const next=await request<Status>({action:'pair-start'});if(alive.current)setStatus(next);}});},[profile.id,autoPrepare]);
 async function refresh(){if(polling.current)return;polling.current=true;const revision=epoch.current;try{const next=await request<Status>({action:'status'});if(alive.current&&revision===epoch.current){setStatus(next);setError('');}}catch(cause){if(alive.current&&revision===epoch.current)setError(cause instanceof Error?cause.message:'não foi possível conferir');}finally{polling.current=false;}}
 useEffect(()=>{if(profile.id==='nati')void refresh();},[profile.id]);
 useEffect(()=>{if(profile.id!=='nati'||!status||!['pairing','awaiting_scan','starting','connecting'].includes(status.phase))return;const timer=window.setInterval(()=>void refresh(),2000);return()=>window.clearInterval(timer);},[profile.id,status?.phase]);
 async function perform(work:()=>Promise<void>){const revision=epoch.current;setBusy(true);setError('');try{await work();}catch(cause){if(alive.current&&revision===epoch.current)setError(cause instanceof Error?cause.message:'não foi possível concluir');}finally{if(alive.current&&revision===epoch.current)setBusy(false);}}
 if(profile.id!=='nati')return null;
 const date=(value?:string)=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'';
 const activeQr=status?.qr&&Date.parse(status.qr.expiresAt)>Date.now()?status.qr:null;
 return <section aria-label="WhatsApp de Nati" data-personal-whatsapp="nati" className="space-y-6 py-5 min-w-0">
  <header className="space-y-3"><h2 className="text-xl tracking-wide">WHATSAPP</h2><p className="text-xs opacity-65 leading-6">conexão própria da Nati, nesta PULSO. nenhum WhatsApp de outra pessoa é reutilizado.</p></header>
  <p role="status" className="text-xs opacity-65">{status?.authenticated?(status.connected?'conta conectada · leitura disponível':status.syncActive?'conta pareada · retomando sincronização':'conta pareada · sincronização parada'):status?.phase==='awaiting_scan'?'QR pronto · aguardando leitura no telefone da Nati':status?.phase==='pairing'?'preparando ou renovando QR…':'conta ainda não conectada'}{status?.phoneMasked?' · '+status.phoneMasked:''}</p>
  {error&&<p role="alert" className="text-xs text-amber-100">{error}</p>}{status?.error&&<p role="alert" className="text-xs text-amber-100">{status.error}</p>}
  <div className="flex flex-wrap gap-5 text-xs"><button type="button" disabled={busy||status?.phase==='pairing'||status?.phase==='awaiting_scan'} className="opacity-75 hover:opacity-100 disabled:opacity-35" onClick={()=>void perform(async()=>{const next=await request<Status>({action:'pair-start'});if(alive.current)setStatus(next);})}>{busy?'preparando…':status?.authenticated?'retomar conexão':'preparar QR do WhatsApp'}</button><button type="button" className="opacity-60 hover:opacity-100" disabled={busy} onClick={()=>void refresh()}>conferir conexão</button></div>
  {activeQr&&<div className="space-y-4"><img src={activeQr.dataUrl} alt="QR para conectar o WhatsApp da Nati" width={320} height={320} className="max-w-full"/><p className="text-xs opacity-65 leading-6">no telefone da Nati: WhatsApp → aparelhos conectados → conectar aparelho. leia este QR. a conexão só será confirmada depois da autenticação do telefone.</p><p className="text-[10px] opacity-45">QR válido até {date(activeQr.expiresAt)}. não encaminhe esta imagem.</p></div>}
  {status?.authenticated&&<div className="space-y-4"><button type="button" disabled={busy} className="text-xs opacity-75 hover:opacity-100" onClick={()=>void perform(async()=>{const data=await request<{items:Chat[]}>({action:'chats',limit:20});if(alive.current)setChats(data.items);})}>ler conversas recentes</button><div className="flex flex-col gap-3">{chats.map(chat=><button type="button" key={chat.jid} className="text-left text-xs opacity-75 hover:opacity-100" aria-pressed={selected?.jid===chat.jid} onClick={()=>void perform(async()=>{const data=await request<{items:Message[]}>({action:'messages',jid:chat.jid,limit:20});if(alive.current){setSelected(chat);setMessages(data.items);}})}>{chat.name||chat.jid}{chat.unread?' · não lida':''}</button>)}</div>{selected&&<section aria-label={'conversa · '+(selected.name||selected.jid)} className="space-y-5"><h3 className="text-sm">{selected.name||selected.jid}</h3>{messages.map(message=><article key={message.id} className="space-y-1"><p className="text-[10px] opacity-45">{message.fromMe?'Nati':message.senderName||'contato'} · {date(message.timestamp)}</p><p className="text-xs whitespace-pre-wrap break-words">{message.text||(message.mediaType?'anexo · '+message.mediaType:'mensagem sem texto')}</p></article>)}</section>}</div>}
  <p className="text-[10px] opacity-45 leading-5">a leitura não envia mensagens nem marca conversas como lidas. respostas e automações não são ativadas pelo pareamento.</p>
 </section>;
}
