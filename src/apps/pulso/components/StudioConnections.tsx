'use client';
import React,{useEffect,useState} from 'react';
import {authService} from '@/shared/services/authService';
import {STUDIO_PROVIDERS,studioProviderState} from '../lib/studioProviders';
import {CapabilityInventory} from './CapabilityInventory';
import {readStudioConnections,saveStudioConnection,type StudioConnectionScope,type StudioConnectionProfile} from '../services/studioConnectionStore';
export function StudioConnections({scope:supplied}:{scope?:StudioConnectionScope}){
 const[scope,setScope]=useState<StudioConnectionScope|null>(supplied||null),[profiles,setProfiles]=useState<StudioConnectionProfile[]>([]),[selected,setSelected]=useState('higgsfield'),[account,setAccount]=useState(''),[secretRef,setSecretRef]=useState(''),[auth,setAuth]=useState('api-key-pair'),[status,setStatus]=useState('');
 const owner=supplied?.ownerId,context=supplied?.contextId;
 useEffect(()=>{let active=true;const resolve=async()=>{await Promise.resolve();if(!active)return;setProfiles([]);setAccount('');setSecretRef('');const s=owner&&context?{ownerId:owner,contextId:context}:{ownerId:(await authService.ensurePulsoAuthReady())!.uid,contextId:'studio'};const ps=await readStudioConnections(s);if(active){setScope(s);setProfiles(ps);}};void resolve().catch(()=>{if(active)setStatus('não foi possível carregar conexões; nenhuma alteração salva');});return()=>{active=false;};},[owner,context]);
 const provider=STUDIO_PROVIDERS.find(p=>p.id===selected)!;
 return <section aria-label="conexões STUDIO" className="space-y-6 py-5 text-xs">
 <h2 className="text-sm tracking-widest">STUDIO · conexões</h2>
 <p className="text-white/45">geração paga e motion por código. sem aluguel de GPU ou CPU adicional.</p>
 <CapabilityInventory bench="studio"/>
 <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!scope)return;void (async()=>{try{await saveStudioConnection(scope,{provider:selected,account,auth,secretRef,state:'awaiting_verification',updatedAt:new Date().toISOString()});setProfiles(await readStudioConnections(scope));setStatus('configuração local salva · autenticação e executor ainda não verificados');}catch(e){setStatus(e instanceof Error?e.message:String(e));}})();}}>
 <select aria-label="provedor da conexão" className="bg-transparent" value={selected} onChange={e=>{const p=STUDIO_PROVIDERS.find(p=>p.id===e.target.value)!;setSelected(p.id);setAuth(p.auth[0]);const old=profiles.find(x=>x.provider===p.id);setAccount(old?.account||'');setSecretRef(old?.secretRef||'');}}>{STUDIO_PROVIDERS.map(p=><option className="bg-neutral-900" key={p.id} value={p.id}>{p.name}</option>)}</select>
 <select aria-label="autenticação da conexão" className="bg-transparent" value={auth} onChange={e=>setAuth(e.target.value)}>{provider.auth.map(a=><option className="bg-neutral-900" key={a}>{a}</option>)}</select>
 <input aria-label="conta da conexão" className="block w-full bg-transparent py-2 outline-none" placeholder="nome da conta / organização" value={account} maxLength={160} onChange={e=>setAccount(e.target.value)}/>
 <input aria-label="referência protegida da conexão" className="block w-full bg-transparent py-2 outline-none" placeholder="REFERÊNCIA_DO_COFRE · não cole a chave" value={secretRef} maxLength={80} onChange={e=>setSecretRef(e.target.value)}/>
 <button type="submit" className="bg-transparent text-white/65 disabled:opacity-30" disabled={!scope||!account.trim()}>[ salvar configuração ]</button>
 <p className="text-white/40">salva apenas metadados neste dispositivo e contexto. referência não cria segredo nem autentica conta. OAuth depende do fluxo oficial; não há login fictício.</p>
 </form>
 {STUDIO_PROVIDERS.map(p=>{const capability=studioProviderState(p.id,profiles.some(x=>x.provider===p.id));return <div key={p.id} data-provider-state={capability.state} className="space-y-2 py-3"><div className="flex flex-wrap gap-4"><span>{p.name}</span><span className="text-white/40">{p.auth.join(' / ')}</span><span className="text-white/35">{capability.label}</span></div><p className="text-white/45 max-w-xl">{p.note}</p><a className="text-white/65 hover:text-white" href={p.url} target="_blank" rel="noreferrer">[ configuração oficial ]</a></div>})}
 <p className="text-white/40">API e OAuth ficam no operador protegido, nunca neste navegador. nenhum botão desta seção contrata plano ou executa geração. login de assinatura não substitui chave de API.</p>
 {status&&<p role="status">{status}</p>}
 </section>;
}
