'use client';
import React,{useEffect,useState} from 'react';
import {doc,onSnapshot,setDoc,arrayUnion} from 'firebase/firestore';
import {db} from '@/shared/lib/firebase/client';
import {authService} from '@/shared/services/authService';
export type ReminderNotice={id:string;text:string;contextId:string;taskId:string};
export function ReminderBanner({notice,onClose,onOpen}:{notice:ReminderNotice|null;onClose:()=>void;onOpen:(n:ReminderNotice)=>Promise<void>}){
 const [muted,setMuted]=useState<string[]|null>(null),[uid,setUid]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let stop:(()=>void)|undefined,cancel=false;void authService.ensurePulsoAuthReady().then(u=>{if(cancel)return;setUid(u.uid);stop=onSnapshot(doc(db,'workspaces/felipe_dutra/pulso_notification_preferences',u.uid),s=>setMuted(s.data()?.mutedTaskIds||[]),()=>setError('não foi possível ler as preferências de avisos'));}).catch(()=>setError('não foi possível ler as preferências de avisos'));return()=>{cancel=true;stop?.()};},[]);
 if(!notice||!muted&&!error||muted?.includes(notice.taskId))return null;
 async function mute(){if(!notice||!uid||!muted)return;setBusy(true);try{await setDoc(doc(db,'workspaces/felipe_dutra/pulso_notification_preferences',uid),{mutedTaskIds:arrayUnion(notice.taskId)},{merge:true});onClose();}catch{setError('não foi possível salvar · tente novamente');}finally{setBusy(false)}}
 return <aside role="status" aria-label="lembrete EIXO" className="animate-fade-in pulso-notification pulso-surface-glass fixed z-[160] right-4 top-24 w-[min(340px,calc(100vw-2rem))] p-6 rounded-2xl"><div className="flex justify-between text-[10px] tracking-widest mb-3"><span>LEMBRETE</span><button aria-label="fechar lembrete" onClick={onClose}>fechar</button></div><button className="text-left text-sm whitespace-pre-wrap w-full" disabled={busy} onClick={()=>{setBusy(true);void onOpen(notice).then(onClose).catch(e=>setError(e.message)).finally(()=>setBusy(false))}}><span>{notice.text}</span><span className="block text-xs mt-4">abrir tarefa →</span></button><button className="text-xs mt-4 opacity-60" title="não mostrar avisos desta tarefa; mantém o lembrete na conversa e o WhatsApp escolhido" disabled={busy||!muted||!notice.taskId} onClick={()=>void mute()}>não mostrar nesta tarefa</button>{error&&<p role="alert" className="text-xs mt-3">{error}</p>}</aside>;
}
