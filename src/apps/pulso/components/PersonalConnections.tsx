'use client';
import React,{useEffect,useState} from 'react';
import {ContextGlass} from './ContextGlass';
import {MailConnections} from './MailConnections';
import {PersonalWhatsAppConnection} from './PersonalWhatsAppConnection';
export function PersonalConnections({initial='google'}:{initial?:'google'|'whatsapp'}){
 const [service,setService]=useState(initial);
 return <section aria-label="conexões pessoais" data-personal-connections="nati" className="space-y-6 min-w-0">
  <nav className="flex gap-6 text-xs" aria-label="serviços pessoais"><button aria-pressed={service==='google'} onClick={()=>setService('google')}>GOOGLE</button><button aria-pressed={service==='whatsapp'} onClick={()=>setService('whatsapp')}>WHATSAPP</button></nav>
  {service==='google'?<MailConnections autoPrepare/>:<PersonalWhatsAppConnection autoPrepare/>}
 </section>;
}
export function PersonalConnectionAccess({profileId}:{profileId:string}){
 const [open,setOpen]=useState(false),[service,setService]=useState<'google'|'whatsapp'>('google');
 useEffect(()=>{
  setOpen(false);if(profileId!=='nati')return;
  const show=(e?:Event)=>{const detail=(e as CustomEvent<{service?:string}>|undefined)?.detail;setService(detail?.service==='whatsapp'?'whatsapp':'google');setOpen(true);};
  const query=new URLSearchParams(location.search);
  if(query.get('connections')==='personal'){setService(query.get('service')==='whatsapp'?'whatsapp':'google');setOpen(true);}
  window.addEventListener('pulso:personal-connections',show);return()=>window.removeEventListener('pulso:personal-connections',show);
 },[profileId]);
 function close(){setOpen(false);const u=new URL(location.href);u.searchParams.delete('connections');u.searchParams.delete('service');history.replaceState(null,'',u);}
 return open&&profileId==='nati'?<ContextGlass label="conexões pessoais · Nati" wide onClose={close}><header className="flex items-center justify-between mb-7"><h2 className="text-sm tracking-widest">CONEXÕES · NATI</h2><button aria-label="fechar conexões pessoais" onClick={close}>×</button></header><PersonalConnections initial={service}/></ContextGlass>:null;
}
