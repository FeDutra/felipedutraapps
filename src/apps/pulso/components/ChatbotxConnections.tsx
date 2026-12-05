'use client';
import React,{useEffect,useState} from 'react';
import {chatbotxRequest} from '../lib/chatbotx';
type Account={id:string;name:string;status:string;statusReason:string|null};
type Provider={provider:string;label:string;strategy:string;availableInEngine:boolean;state:string;accounts:Account[];requirements:string[]};
type Catalog={contextId:string;workspaceId:string;checkedAt:string;providers:Provider[];connectedAccounts:number};
const stateLabel:Record<string,string>={connected:'conectado',attention:'precisa de revisão',credential_required:'conexão pendente',engine_path_required:'rota específica pendente',unavailable:'indisponível neste contexto',authorization_required:'autorização pendente',setup_required:'configuração pendente'};
const accountLabel:Record<string,string>={connected:'conectado',degraded:'com falha',needs_reauth:'renovar autorização',paused:'pausado',disconnected:'desconectado'};
export function ChatbotxConnections({contextId}:{contextId:string}){
 const [catalog,setCatalog]=useState<Catalog|null>(null),[selected,setSelected]=useState('instagram'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{let live=true;queueMicrotask(()=>{if(live){setCatalog(null);setError('');setBusy(true);}});void chatbotxRequest<Catalog>({action:'connectionCatalog',contextId}).then(r=>{if(live&&r.contextId===contextId)setCatalog(r);}).catch(e=>{if(live)setError(e instanceof Error?e.message:'não foi possível verificar os canais');}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[contextId,reload]);
 const provider=catalog?.providers.find(p=>p.provider===selected)||catalog?.providers[0];
 return <section data-chatbotx-connections={contextId} className="space-y-6">
  <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-light">CANAIS</h2><button className="app-secondary" disabled={busy} onClick={()=>setReload(r=>r+1)}>verificar conexões</button></div>
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
  <p role="status" className="app-caption">{busy?'consultando canais na fonte…':catalog?catalog.connectedAccounts?`${catalog.connectedAccounts} conta(s) conectada(s) no motor`:'nenhuma conta conectada neste motor':''}</p>
  {catalog&&<div className="grid gap-8 md:grid-cols-[minmax(160px,1fr)_2fr]">
   <nav aria-label="canais disponíveis no motor" className="space-y-1">{catalog.providers.map(p=><button key={p.provider} className="app-object min-h-11" aria-pressed={provider?.provider===p.provider} onClick={()=>setSelected(p.provider)}>{p.label}<span className="app-caption">{stateLabel[p.state]||'verificar'}</span></button>)}</nav>
   {provider&&<div data-chatbotx-provider={provider.provider} className="space-y-5"><h3 className="app-eyebrow">{provider.label.toUpperCase()}</h3><p className="text-sm">{stateLabel[provider.state]||'verificar'}</p>
    {provider.accounts.map(a=><p key={a.id} className="text-sm">{a.name||a.id} · {accountLabel[a.status]||'verificar estado'}</p>)}
    {provider.requirements.length>0&&<ol className="list-decimal pl-5 space-y-3 text-sm opacity-80">{provider.requirements.map(r=><li key={r}>{r}</li>)}</ol>}
    {provider.provider.startsWith('instagram')&&<p className="app-caption">o acesso de publicação já usado na TRAMA permanece separado. este motor precisa de autorização para mensagens e comentários.</p>}
    <p className="app-caption">conectar a conta não ativa fluxos. os gatilhos preparados aqui permanecem inativos.</p>
   </div>}
  </div>}
 </section>;
}
