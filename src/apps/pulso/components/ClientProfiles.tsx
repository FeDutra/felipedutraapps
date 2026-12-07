'use client';
import React,{createContext,useContext,useEffect,useState} from 'react';
import dynamic from 'next/dynamic';
import {Check} from 'lucide-react';
import {AnimatePresence} from 'framer-motion';
import {ContextGlass} from './ContextGlass';
import './business-workspace.css';
import {LoginScreen} from './auth/AuthGate';
import {workbenchFetch as fetch} from '../services/workbenchTransport';
import {authService} from '@/shared/services/authService';
import {resolveBusinessSection} from '../lib/businessDna';
import {ClientProfile,OWNER_PROFILE,setClientProfile} from '../lib/clientProfiles';
const BusinessWorkspace=dynamic(()=>import('./BusinessWorkspace'),{ssr:false,loading:()=> <div role="status" className="fixed bottom-8 right-8 text-xs">abrindo negócio…</div>});
type State={profile:ClientProfile;profiles:ClientProfile[];enabled:boolean;openBusiness:()=>void;openAccount:()=>void;select:(id:string)=>Promise<void>;save:(data:ClientProfile)=>Promise<ClientProfile>};
const Context=createContext<State>({profile:OWNER_PROFILE,profiles:[OWNER_PROFILE],enabled:false,openBusiness:()=>{},openAccount:()=>{},select:async()=>{},save:async p=>p});
export const useClientProfiles=()=>useContext(Context);
async function api(input:unknown){const user=await authService.ensurePulsoAuthReady();const r=await fetch('/api/pulso/client-profiles',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},body:JSON.stringify(input),credentials:'same-origin'});const data=await r.json();if(!r.ok)throw Error(data.error||'não foi possível ler o perfil');return data as {profiles:ClientProfile[];selected:string};}
export function ClientProfilesProvider({children}:{children:React.ReactNode}){
 const enabled=process.env.NEXT_PUBLIC_PULSO_BUSINESS_WEB==='1';
 const [businessSection,setBusinessSection]=useState(()=>typeof window!=='undefined'?resolveBusinessSection(new URLSearchParams(window.location.search).get('business')):null);
 const businessOpen=businessSection!==null;
 const [accountOpen,setAccountOpen]=useState(false);
 function changeBusinessSection(section:string){const safe=resolveBusinessSection(section);if(!safe)return;setBusinessSection(safe);const u=new URL(location.href);u.searchParams.set('business',safe);history.replaceState(null,'',u);}
 function openBusiness(){changeBusinessSection('overview');}
 function closeBusiness(){setBusinessSection(null);const u=new URL(location.href);u.searchParams.delete('business');history.replaceState(null,'',u);}
 const [profile,setProfile]=useState(OWNER_PROFILE),[profiles,setProfiles]=useState([OWNER_PROFILE]),[ready,setReady]=useState(!enabled),[error,setError]=useState('');
 async function load(){setError('');try{const data=await api({action:'read'}),wanted=new URLSearchParams(location.search).get('client')||data.selected,p=data.profiles.find(p=>p.id===wanted);if(!p)throw Error('perfil não encontrado · escolha um perfil disponível');setClientProfile(p);setProfiles(data.profiles);setProfile(p);setReady(true);}catch(e){setError((e as Error).message);}}
 useEffect(()=>{
  if(enabled){
   if(new URLSearchParams(location.search).get('client')===OWNER_PROFILE.id){setClientProfile(OWNER_PROFILE);setReady(true);}
   void Promise.resolve().then(load);
  }else{
   setClientProfile(OWNER_PROFILE);
  }
 },[enabled]);
 useEffect(()=>{const refresh=()=>{void load();};window.addEventListener('pulso:client-profile-updated',refresh);return()=>window.removeEventListener('pulso:client-profile-updated',refresh);},[]);
 const value:State={profile,profiles,enabled,openBusiness,openAccount:()=>setAccountOpen(true),select:async id=>{const data=await api({action:'select',profileId:id});const next=data.profiles.find(p=>p.id===id);if(!next)throw Error('perfil não encontrado');setClientProfile(next);setProfiles(data.profiles);setProfile(next);const url=new URL(location.href);url.searchParams.set('client',id);history.replaceState(null,'',url);},save:async p=>{let data;try{data=await api({action:'save',profileId:p.id,revision:p.revision,businessName:p.businessName,setup:p.setup,businessDna:p.businessDna});}catch(error){try{const fresh=await api({action:'read'}),current=fresh.profiles.find(v=>v.id===p.id);if(current){setProfiles(fresh.profiles);setProfile(current);setClientProfile(current);}}catch{}throw error;}const next=data.profiles.find(v=>v.id===p.id)!;setClientProfile(next);setProfiles(data.profiles);setProfile(next);return next;}};
 if(!ready)return <div className="theme-her min-h-screen flex flex-col items-center justify-center gap-5 text-sm" role="status"><p>{error||'abrindo seu perfil…'}</p>{error&&<><button onClick={()=>void load()}>tentar novamente</button><LoginScreen compact onSuccess={()=>void load()}/></>}</div>;
 return <Context.Provider value={value}><React.Fragment key={profile.id}>{children}</React.Fragment>{businessOpen&&profile.kind==='client'&&<BusinessWorkspace key={profile.id} initialSection={businessSection||'overview'} onSectionChange={changeBusinessSection} profile={profile} save={value.save} onClose={closeBusiness}/>}{accountOpen&&<ContextGlass label="conta" surfaceClassName="pulso-business-lens" onClose={()=>setAccountOpen(false)}><header className="flex items-center justify-between gap-6 mb-8"><h2 className="text-xs tracking-widest">CONTA</h2><button aria-label="fechar conta" onClick={()=>setAccountOpen(false)} className="min-h-11 min-w-11">×</button></header><dl className="space-y-7 text-sm"><div><dt className="text-[10px] opacity-50 uppercase mb-2">acesso piloto</dt><dd>{authService.getCurrentUser()?.displayName||"conta do piloto"}</dd></div><div><dt className="text-[10px] opacity-50 uppercase mb-2">negócio selecionado</dt><dd>{profile.businessName}</dd></div></dl><p className="text-xs leading-6 opacity-55 mt-8">Neste piloto, você opera este negócio pela sua conta. Convites e acessos de equipe ainda não estão disponíveis.</p><p className="mt-10 text-[9px] tracking-[.22em] opacity-40">ÉDEN · SISTEMA OPERACIONAL</p></ContextGlass>}</Context.Provider>;
}
export async function loadProfileHistory(profileId:string){return await api({action:'history',profileId}) as unknown as {revisions:ClientProfile[]};}
export function ClientProfileBusinessMenu({onOpen}:{onOpen:()=>void}){
 const state=useClientProfiles();if(!state.enabled||state.profile.kind!=='client')return null;
 return <div data-business-account-menu={state.profile.id} className="flex flex-col gap-3"><div className="flex items-center justify-between gap-5"><p className="text-[10px] tracking-widest opacity-50">CONTA E NEGÓCIO</p><button aria-label="fechar mais opções" className="min-h-11 min-w-11" onClick={onOpen}>×</button></div><button type="button" className="text-left text-sm py-2 min-h-11" onClick={()=>{onOpen();state.openBusiness();}}>negócio</button><button type="button" className="text-left text-sm py-2 min-h-11" onClick={()=>{onOpen();state.openAccount();}}>conta</button><p className="text-[9px] tracking-[.22em] opacity-40 mt-5">ÉDEN</p></div>;
}
export function ClientProfileControl({beforeChange}:{beforeChange:()=>Promise<boolean>}){
 const state=useClientProfiles(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!state.enabled||state.profiles.length<2)return null;
 return <><button type="button" aria-label={'trocar perfil · '+state.profile.name} aria-haspopup="dialog" aria-expanded={open} className="text-[10px] md:text-xs tracking-wide bg-transparent border-none min-h-10 opacity-70 hover:opacity-100" onClick={()=>{setError('');setOpen(true)}}>[ {state.profile.name.toLocaleLowerCase('pt-BR')} ]</button>
 <AnimatePresence>{open&&<ContextGlass label="trocar negócio" onClose={()=>setOpen(false)}><header className="flex justify-between items-center gap-6 mb-6"><h2 className="text-xs tracking-widest">TROCAR NEGÓCIO</h2><button onClick={()=>setOpen(false)} aria-label="fechar perfis" className="min-h-11 min-w-11">×</button></header>
 <div className="flex flex-col gap-3" role="group" aria-label="selecionar perfil">{state.profiles.map(p=><button key={p.id} aria-pressed={p.id===state.profile.id} disabled={busy} className="pulso-profile-option flex items-center justify-between gap-6 text-sm py-3 text-left" onClick={async()=>{if(p.id===state.profile.id){setOpen(false);return;}setBusy(true);setError('');try{if(await beforeChange()){await state.select(p.id);setOpen(false);}}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><span>{p.name}</span>{p.id===state.profile.id&&<Check data-profile-active aria-label="perfil ativo" size={16} strokeWidth={1.5}/>}</button>)}</div>
 {error&&<p role="alert" className="text-sm mt-5">{error}</p>}
 </ContextGlass>}</AnimatePresence></>;
}
