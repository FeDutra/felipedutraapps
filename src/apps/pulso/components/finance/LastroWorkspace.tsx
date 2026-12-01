'use client';
import {workbenchFetch as fetch} from '@/apps/pulso/services/workbenchTransport';

import {useCallback,useEffect,useRef,useState} from 'react';
import {authService} from '@/shared/services/authService';
import {ProductionBench} from '../ProductionBench';
import {MiniappHeader} from '../MiniappHeader';
import {BenchTopMenu} from '../BenchTopMenu';
import {AGENT_IDENTITIES} from '../../lib/assistantIdentity';
import FinanceWorkspace,{financeSections,financeDate,type Section} from './FinanceWorkspace';
import type {FinanceSnapshot} from './financeTypes';
import LastroEngineWorkspace from './LastroEngineWorkspace';
type LastroProps={onClose:()=>void;onPrepareRequest:(text:string)=>void;scope?:'self'|'business'};
export default function LastroWorkspace({scope='self',...props}:LastroProps){return <LastroRouter key={scope} scope={scope} {...props}/>;}
function LastroRouter({scope='self',...props}:LastroProps){const [engines,setEngines]=useState(scope==='business');return engines?<LastroEngineWorkspace scope={scope} {...props} onLegacy={scope==='self'?()=>setEngines(false):undefined}/>:<LegacyLastroWorkspace {...props} onChooseEngine={()=>setEngines(true)}/>;}
function LegacyLastroWorkspace({onClose,onPrepareRequest,onChooseEngine}:{onClose:()=>void;onPrepareRequest:(text:string)=>void;onChooseEngine:()=>void}){
 const[data,setData]=useState<FinanceSnapshot|null>(null),[section,setSection]=useState<Section|'connections'>('overview'),[hidden,setHidden]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const serial=useRef(0),abort=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{const n=++serial.current;abort.current?.abort();const c=new AbortController();abort.current=c;setBusy(true);setError('');const timer=setTimeout(()=>c.abort(),25000);
 try{const user=authService.getCurrentUser();if(!user||user.isAnonymous)throw Error('entre na PULSO para consultar o financeiro');
 const r=await fetch('/api/pulso/lastro/snapshot',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken()},signal:c.signal,cache:'no-store'});const value=await r.json();if(!r.ok)throw Error(value.error==='snapshot_not_ready'?'a projeção desta conta ainda não está disponível':'não foi possível atualizar a leitura');if(value.version!==1||!Array.isArray(value.transactions)||!Array.isArray(value.bank?.balances))throw Error('leitura financeira inválida');if(serial.current===n)setData(value);
 }catch(e){if(serial.current===n)setError(c.signal.aborted?'a consulta demorou; tente atualizar':e instanceof Error?e.message:'fonte indisponível');}finally{clearTimeout(timer);if(serial.current===n)setBusy(false);}},[]);
 useEffect(()=>{const off=authService.onAuthStateChange(()=>{serial.current++;abort.current?.abort();setData(null);setHidden(true);void refresh();});return()=>{serial.current++;abort.current?.abort();off();};},[refresh]);
 // Refresh only the existing private projection; no bank sync or user action.
 useEffect(()=>{const check=()=>{if(document.visibilityState==='visible')void refresh();};
 const tick=setInterval(check,60000);const visible=()=>{if(document.visibilityState==='visible')void refresh();};
 document.addEventListener('visibilitychange',visible);window.addEventListener('focus',check);
 return()=>{clearInterval(tick);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',check);};},[refresh]);
 const identity=AGENT_IDENTITIES.financeiro;
 const tools=<div className="space-y-6 text-xs leading-6"><button onClick={()=>setHidden(v=>!v)} aria-pressed={hidden}>[ {hidden?'mostrar':'ocultar'} valores ]</button><button className="block" onClick={()=>void refresh()} disabled={busy}>[ {busy?'consultando…':'atualizar leitura'} ]</button><p>leitura automática · 1 min</p><p>cobertura familiar parcial</p>{data&&<><p>fonte bancária<br/>{financeDate(data.sourceUpdatedAt,true)}</p><p>coleta<br/>{financeDate(data.collectedAt,true)}</p><p>{data.sourceState==='available'?'disponível na última coleta':'fonte desatualizada ou indisponível'}</p><p>{data.reconciliation.counts.ambiguous||0} ambiguidades · {data.reconciliation.counts.review_candidate||0} correspondências para revisar</p></>}<button onClick={()=>setSection('connections')}>[ conferir conexões ]</button><button onClick={()=>onPrepareRequest('LASTRO · Self · financeiro familiar: revisar a cobertura, as pendências e o recorte atual. Não presumir finalidade pela conta; não pagar nem movimentar dinheiro.')}>[ preparar revisão na conversa ]</button></div>;
 return <section aria-label="LASTRO Self" className="h-full flex flex-col min-h-0" data-lastro-version="self-v1" aria-busy={busy}>
 <MiniappHeader name={identity.name} glyph={identity.glyph} description="financeiro familiar" contextLabel="SELF" onClose={onClose}/>
 <ProductionBench name="lastro" toolsLabel="fontes" library={<div className="text-xs leading-7 space-y-5"><p className="tracking-widest">FAMÍLIA</p><p>Fe · Nati</p><button aria-current="page" className="block" onClick={()=>setSection('overview')}>financeiro familiar</button><a className="block" href="https://app.notion.com/p/6395166d310582ad82d0014bad33b907" target="_blank" rel="noreferrer">fonte no Notion ↗</a><p className="opacity-60">leitura integrada · sem duplicar lançamentos</p><button className="block min-h-11" onClick={onChooseEngine}>[ outros motores financeiros ]</button></div>} tools={tools} navigation={<BenchTopMenu label="vistas do lastro" value={section} items={[...financeSections.map(([id,label])=>({id,label})),{id:'connections',label:'conexões'}]} onChange={v=>setSection(v as Section|'connections')}/>}>
 {error&&<p role="alert" className="p-6 text-xs">{error}. {data?'A leitura anterior permanece visível, sem atualização.':''}</p>}
 {!data&&<p className="p-6 text-xs opacity-60">{busy?'consultando fontes autorizadas…':'nenhum valor presumido'}</p>}
 {data&&<div hidden={section==='connections'}><FinanceWorkspace data={data} hidden={hidden} section={section==='connections'?'accounts':section} setSection={setSection}/></div>}
 {section==='connections'&&<div className="px-6 py-8 text-xs leading-7 space-y-7"><h3 className="text-lg font-light">conexões e cobertura</h3><button className="min-h-11" onClick={onChooseEngine}>[ consultar motores financeiros ]</button><div><h4>Pluggy · Fe</h4><p>{data?.sourceState==='available'?'fonte disponível na última coleta':'posição atual não confirmada'}</p><p>Nubank Pulso · saldo e movimentos observados. Natureza pessoal ou empresarial depende da classificação, não do nome.</p></div><div><h4>Notion · financeiro familiar</h4><p>{data?.coverage.notionComplete?'bases consultadas integralmente no escopo mapeado':'cobertura da consulta não confirmada'}</p><p>cadastros de planejamento, sujeitos a revisão; não confirmam saldo nem recebimento bancário</p></div><div><h4>Nati · Inter PF e PJ</h4><p>histórico disponível; sem conexão bancária atual comprovada</p><p>A autorização de cada conta precisa ser feita pela Nati no provedor. A conta PJ não vira despesa familiar automaticamente.</p></div><div><h4>Fe · Nubank pessoal e cartão</h4><p>histórico disponível; posição atual pendente</p></div><button onClick={()=>onPrepareRequest('LASTRO · Self: preparar a conexão de Nati (Inter PF/PJ) e Nubank pessoal/cartão, preservando titularidade, consentimento e escopo por conta. A conexão atual do Fe já funciona; não resetar nem duplicar. Apresentar o percurso oficial antes de iniciar nova autorização.')}>[ preparar conexão na conversa ]</button><p className="opacity-60">MeuPluggy renova a fonte a cada 24h. Atualizar leitura não força a atualização do banco. Conectar não autoriza pagamentos.</p></div>}
 </ProductionBench></section>;
}
