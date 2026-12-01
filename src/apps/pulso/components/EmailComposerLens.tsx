'use client';
import React,{useState,useRef} from 'react';
import dynamic from 'next/dynamic';
import {AnimatePresence} from 'framer-motion';
import {X,Eye,PenLine,Save} from 'lucide-react';
import {ContextGlass} from './ContextGlass';
import {authService} from '@/shared/services/authService';
import {emailRequest,type EngineCampaign,type EngineEmail} from '../lib/emailWorkspace';
const Editor=dynamic(()=>import('./EmailRichEditor'),{ssr:false,loading:()=> <p>abrindo escrita…</p>});
export function EmailComposerLens({campaign,email,onClose,onSaved}:{campaign:EngineCampaign;email:EngineEmail;onClose:()=>void;onSaved:(c:EngineCampaign)=>void}){
 const storageKey='pulso:email-composer:v2:'+authService.getCurrentUser()?.uid+':'+campaign.id+':'+email.id;
 const [draft,setDraft]=useState(()=>{try{const d=JSON.parse(localStorage.getItem(storageKey)||'null');if(d&&d.id===email.id)return d as EngineEmail;}catch{}return email;});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState<'write'|'preview'>('write');const closed=useRef(false);
 const dirty=JSON.stringify([draft.subject,draft.preheader,draft.body,draft.blocks])!==JSON.stringify([email.subject,email.preheader,email.body,email.blocks]);
 function patch(change:Partial<EngineEmail>){const next={...draft,...change};setDraft(next);try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{setError('não foi possível preservar localmente; salve antes de fechar');}}
 function close(){if(busy)return;if(dirty){try{localStorage.setItem(storageKey,JSON.stringify(draft));}catch{setError('não foi possível preservar; mantenha a LENTE aberta');return;}}closed.current=true;onClose();}
 async function save(){setBusy(true);setError('');try{const blocks=draft.blocks?.length?draft.blocks:draft.body.split(/\n\n/).map(t=>({type:'paragraph',content:t}));const c=await emailRequest<EngineCampaign>({action:'saveEmail',campaignId:campaign.id,emailId:email.id,revision:draft.revision,subject:draft.subject,preheader:draft.preheader,body:draft.body,blocks});if(closed.current)return;localStorage.removeItem(storageKey);setDraft(c.emails.find(e=>e.id===email.id)!);onSaved(c);}catch(e){setError(e instanceof Error?e.message:'falha ao salvar');}finally{setBusy(false);}}
 return <AnimatePresence><ContextGlass label={'redigir e-mail · '+campaign.name} wide onClose={close}><div data-email-lens="v2" className="email-lens"><header className="app-toolbar justify-between"><div><p className="app-eyebrow">{campaign.name} · E-MAIL</p><h2 className="text-xl">{email.name}</h2></div><button type="button" aria-label="fechar editor de e-mail" disabled={busy} onClick={close}><X size={20}/></button></header><div className="app-toolbar"><button type="button" aria-pressed={mode==='write'} onClick={()=>setMode('write')}><PenLine size={15}/> escrever</button><button type="button" aria-pressed={mode==='preview'} onClick={()=>setMode('preview')}><Eye size={15}/> revisar</button><span className="app-caption">{dirty?'revisão local preservada':'salvo no motor'} · rascunho</span><button type="button" className="app-primary ml-auto" disabled={busy||!dirty} onClick={()=>void save()}><Save size={14}/>{busy?'salvando…':'salvar e-mail'}</button></div>
 <p className="app-caption">remetente planejado · {email.sender} · nenhum envio ao salvar</p>
 {error&&<p role="alert" className="text-sm">{error}</p>}
 {mode==='write'?<><label className="block text-xs">assunto<input aria-label="assunto do e-mail" className="app-input text-lg" value={draft.subject} disabled={busy} onChange={e=>patch({subject:e.target.value})}/></label><label className="block text-xs">prévia na caixa<input aria-label="prévia do e-mail" className="app-input" maxLength={130} value={draft.preheader} disabled={busy} onChange={e=>patch({preheader:e.target.value})}/></label><Editor blocks={draft.blocks} body={draft.body} disabled={busy} onChange={(blocks,body)=>patch({blocks,body})}/></>:<article className="email-reading"><p className="app-caption">prévia textual da revisão · HTML formatado fica disponível após salvar</p><h3>{draft.subject}</h3><p>{draft.preheader}</p><div className="whitespace-pre-wrap leading-8">{draft.body}</div>{!dirty&&<iframe sandbox="" title="e-mail formatado salvo" srcDoc={email.html} className="w-full min-h-96 mt-8"/>}<p className="app-caption">sair das correspondências · link individual incluído no envio futuro</p></article>}
 </div></ContextGlass></AnimatePresence>;
}
