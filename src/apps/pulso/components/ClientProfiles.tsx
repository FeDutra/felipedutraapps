'use client';
import {PersonalConnectionAccess} from './PersonalConnections';
import React,{createContext,useContext,useEffect,useState,useCallback,useRef} from 'react';
import dynamic from 'next/dynamic';
import {Check} from 'lucide-react';
import {AnimatePresence} from 'framer-motion';
import {ContextGlass} from './ContextGlass';
import './business-workspace.css';
import {AuthOrb} from './auth/AuthGate';
import {clientProfilesRequest as api,verifiedActorLabel,type VerifiedActor} from '../services/clientAccessApi';
import ClientAccessPanel from './ClientAccessPanel';
import ClientMemberWorkspace from './ClientMemberWorkspace';
import {authService} from '@/shared/services/authService';
import {resolveBusinessSection} from '../lib/businessDna';
import {ClientProfile,OWNER_PROFILE,setClientProfile,trustedMemberProfile,isolatedProfile} from '../lib/clientProfiles';
const BusinessWorkspace=dynamic(()=>import('./BusinessWorkspace'),{ssr:false,loading:()=> <div role="status" className="fixed bottom-8 right-8 text-xs">abrindo negócio…</div>});
type State={actor?:VerifiedActor;profile:ClientProfile;profiles:ClientProfile[];enabled:boolean;canManageAccess:boolean;openBusiness:()=>void;openAccount:()=>void;select:(id:string)=>Promise<void>;save:(data:ClientProfile)=>Promise<ClientProfile>};
type ProfilePayload={profiles:ClientProfile[];selected:string;canManageAccess?:boolean;identity?:VerifiedActor};
const PROFILE_TIMEOUT_MS=12000;
async function boundedProfileRead<T>(input:unknown):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([api<T>(input),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('não foi possível carregar seu perfil · tente novamente')),PROFILE_TIMEOUT_MS);})]);}
 finally{if(timer)clearTimeout(timer);}
}
const Context=createContext<State>({profile:OWNER_PROFILE,profiles:[OWNER_PROFILE],enabled:false,canManageAccess:false,openBusiness:()=>{},openAccount:()=>{},select:async()=>{},save:async p=>p});
export const useClientProfiles=()=>useContext(Context);
export function ClientProfilesProvider({children}:{children:React.ReactNode}){
 const enabled=process.env.NEXT_PUBLIC_PULSO_BUSINESS_WEB==='1';
 const [businessSection,setBusinessSection]=useState(()=>typeof window!=='undefined'?resolveBusinessSection(new URLSearchParams(window.location.search).get('business')):null);
 const [accountOpen,setAccountOpen]=useState(false),[profile,setProfile]=useState(OWNER_PROFILE),[profiles,setProfiles]=useState([OWNER_PROFILE]),[ready,setReady]=useState(!enabled),[error,setError]=useState(''),[canManageAccess,setCanManageAccess]=useState(false),[actor,setActor]=useState<VerifiedActor>();
 const epoch=useRef(0),identity=useRef('');
 function changeBusinessSection(section:string){const safe=resolveBusinessSection(section);if(!safe)return;setBusinessSection(safe);const u=new URL(location.href);u.searchParams.set('business',safe);history.replaceState(null,'',u);}
 function closeBusiness(){setBusinessSection(null);const u=new URL(location.href);u.searchParams.delete('business');history.replaceState(null,'',u);}
 const clearAccess=useCallback(()=>{epoch.current++;setReady(false);setProfiles([]);setCanManageAccess(false);setActor(undefined);setProfile(OWNER_PROFILE);setClientProfile(OWNER_PROFILE);},[]);
 const load=useCallback(async()=>{
  const requestEpoch=++epoch.current;setError('');
  try{
   let data=await boundedProfileRead<ProfilePayload>({action:'read'});if(requestEpoch!==epoch.current)return;
   const wanted=new URLSearchParams(location.search).get('client')||data.selected;
   if(data.selected!==wanted&&data.profiles.some(item=>item.id===wanted)){data=await boundedProfileRead<ProfilePayload>({action:'select',profileId:wanted});if(requestEpoch!==epoch.current)return;}
   const next=data.profiles.find(item=>item.id===wanted);
   if(!next)throw Object.assign(Error('este perfil não está autorizado para sua conta'),{status:403});
   const user=authService.getCurrentUser();setClientProfile(next);setProfile(next);setProfiles(data.profiles);setCanManageAccess(data.canManageAccess===true);setActor(data.identity||(user?.email?{uid:user.uid,email:user.email}:undefined));setReady(true);
  }catch(cause){if(requestEpoch!==epoch.current)return;if([401,403].includes((cause as Error&{status?:number}).status||0))clearAccess();setError((cause as Error).message);}
 },[clearAccess]);
 useEffect(()=>{
  if(!enabled){setClientProfile(OWNER_PROFILE);return;}
  const unsubscribe=authService.onAuthStateChange(user=>{if(identity.current!==user?.uid){identity.current=user?.uid||'';clearAccess();}if(user&&!user.isAnonymous)void load();});
  return()=>{epoch.current++;unsubscribe();};
 },[enabled,clearAccess,load]);
 useEffect(()=>{
  if(!enabled)return;
  const refresh=()=>{void load();},denied=()=>{if(isolatedProfile(profile)){clearAccess();setError('acesso não confirmado · seus dados não foram alterados');}};
  window.addEventListener('pulso:client-profile-updated',refresh);window.addEventListener('pulso:client-access-denied',denied);window.addEventListener('focus',refresh);
  const timer=isolatedProfile(profile)?window.setInterval(()=>{if(!document.hidden)void load();},30000):undefined;
  return()=>{window.removeEventListener('pulso:client-profile-updated',refresh);window.removeEventListener('pulso:client-access-denied',denied);window.removeEventListener('focus',refresh);if(timer)window.clearInterval(timer);};
 },[enabled,load,clearAccess,profile.access]);
 async function acceptAccess(){setError('');try{const profileId=new URLSearchParams(location.search).get('client');if(!profileId||profileId==='fe')throw Error('abra o link do negócio para aceitar o acesso');await api({action:'acceptAccess',profileId});await load();}catch(cause){setError((cause as Error).message);}}
 const value:State={actor,profile,profiles,enabled,canManageAccess,openBusiness:()=>changeBusinessSection('overview'),openAccount:()=>setAccountOpen(true),select:async id=>{
  const data=await api<ProfilePayload>({action:'select',profileId:id}),next=data.profiles.find(item=>item.id===id);if(!next)throw Error('perfil não encontrado');epoch.current++;setClientProfile(next);setProfile(next);setProfiles(data.profiles);setCanManageAccess(data.canManageAccess===true);if(data.identity)setActor(data.identity);const url=new URL(location.href);url.searchParams.set('client',id);history.replaceState(null,'',url);
 },save:async input=>{
  let data:ProfilePayload;
  try{data=await api<ProfilePayload>({action:'save',profileId:input.id,revision:input.revision,businessName:input.businessName,setup:input.setup,businessDna:input.businessDna});}
  catch(cause){try{await load();}catch{}throw cause;}
  const next=data.profiles.find(item=>item.id===input.id);if(!next)throw Error('perfil não confirmado após salvar');setClientProfile(next);setProfile(next);setProfiles(data.profiles);return next;
 }};
 if(!ready)return <main className="pulso-auth-entry"><div className="pulso-auth-content"><AuthOrb/><header className="pulso-auth-heading"><h1 className="pulso-auth-wordmark">PULSO</h1><p className="pulso-auth-signature">ÉDEN</p></header><p className="pulso-auth-status" role={error?'alert':'status'}>{error||'abrindo seu perfil…'}</p>{error&&<><p className="pulso-auth-status">{authService.getCurrentUser()?.email}</p>{authService.getCurrentUser()?.email&&new URLSearchParams(location.search).get('client')&&<button className="pulso-auth-button" onClick={()=>void acceptAccess()}>aceitar acesso a este negócio</button>}<button className="pulso-auth-button" onClick={()=>void load()}>tentar novamente</button><button className="pulso-auth-button" onClick={()=>void authService.logout()}>entrar com outra conta</button></>}</div></main>;
 return <Context.Provider value={value}>
  <React.Fragment key={(actor?.uid||'owner')+':'+profile.id}>{profile.access==='member-pilot'&&!trustedMemberProfile(profile)?<ClientMemberWorkspace profile={profile} actor={actor} onRefresh={load}/>:children}</React.Fragment>
  {businessSection&&profile.kind==='client'&&profile.access!=='member-pilot'&&<BusinessWorkspace key={profile.id} initialSection={businessSection} onSectionChange={changeBusinessSection} profile={profile} save={value.save} onClose={closeBusiness}/>}
  <PersonalConnectionAccess profileId={profile.id}/>{accountOpen&&<ContextGlass label="conta" surfaceClassName="pulso-business-lens" onClose={()=>setAccountOpen(false)}><header className="flex items-center justify-between gap-6 mb-8"><h2 className="text-xs tracking-widest">CONTA</h2><button aria-label="fechar conta" onClick={()=>setAccountOpen(false)} className="min-h-11 min-w-11">×</button></header><dl className="space-y-7 text-sm"><div><dt className="text-[10px] opacity-50 uppercase mb-2">pessoa</dt><dd>{verifiedActorLabel(actor)||authService.getCurrentUser()?.email||'conta verificada'}</dd></div><div><dt className="text-[10px] opacity-50 uppercase mb-2">negócio selecionado</dt><dd>{profile.businessName}</dd></div></dl>{canManageAccess&&profile.kind==='client'?<ClientAccessPanel profileId={profile.id}/>:<p className="text-xs leading-6 opacity-55 mt-8">Somente os perfis autorizados para seu login ficam disponíveis.</p>}<p className="mt-10 text-[9px] tracking-[.22em] opacity-40">ÉDEN · SISTEMA OPERACIONAL</p></ContextGlass>}
 </Context.Provider>;
}
export async function loadProfileHistory(profileId:string){return await api<{revisions:ClientProfile[]}>({action:'history',profileId});}
export function ClientProfileBusinessMenu({onOpen}:{onOpen:()=>void}){
 const state=useClientProfiles();if(!state.enabled||state.profile.kind==='owner')return null;
 if(state.profile.kind==='personal')return <div className="flex flex-col gap-5 text-xs"><button onClick={()=>{onOpen();window.dispatchEvent(new CustomEvent('pulso:personal-connections',{detail:{service:'google'}}));}}>conexões pessoais</button><button onClick={()=>{onOpen();state.openAccount();}}>conta</button></div>;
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
