'use client';
import React,{useEffect,useState} from 'react';
import {clientProfilesRequest as api} from '../services/clientAccessApi';
type Role='viewer'|'editor';
type AccessRow={id:string;email:string;subjectId:string;name?:string;role:Role;status:string;revision:number};
type AccessList={profileId:string;invites:AccessRow[];members:AccessRow[]};
const roleLabel=(role:Role)=>role==='editor'?'edição de conteúdo':'leitura';
const statusLabel=(status:string)=>({pending:'aguardando entrada',active:'ativo',revoked:'revogado'}[status]||status);
const field='w-full min-h-11 bg-transparent py-2 text-sm outline-none border-b border-current/10 focus:border-current/50';
function personId(name:string){return name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);}
export default function ClientAccessPanel({profileId}:{profileId:string}){
  const [data,setData]=useState<AccessList|null>(null),[name,setName]=useState(''),[email,setEmail]=useState(''),[role,setRole]=useState<Role>('viewer'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  async function load(){const next=await api<AccessList>({action:'accessList',profileId});setData(next);}
  useEffect(()=>{let live=true;void api<AccessList>({action:'accessList',profileId}).then(next=>{if(live)setData(next);}).catch(error=>{if(live)setNotice(error.message);});return()=>{live=false;};},[profileId]);
  async function save(event:React.FormEvent){
    event.preventDefault();if(busy)return;setBusy(true);setNotice('');
    try{
      const normalized=email.trim().toLowerCase(),current=data?.invites.find(row=>row.email===normalized);
      const subjectId=current?.subjectId||personId(name);
      if(!/^[a-z][a-z0-9_-]{2,63}$/.test(subjectId))throw Error('informe o nome da pessoa com pelo menos três letras');
      await api({action:'accessUpsert',profileId,email:normalized,subjectId,name:name.trim(),role,revision:current?.revision??0});
      await load();setEmail('');setName('');setNotice('acesso preparado · nenhum e-mail foi enviado');
    }catch(error){setNotice((error as Error).message);}finally{setBusy(false);}
  }
  async function revoke(row:AccessRow,kind:'member'|'invite'){
    if(busy)return;setBusy(true);setNotice('');
    try{await api({action:kind==='member'?'accessRevoke':'accessCancel',profileId,...(kind==='member'?{membershipId:row.id}:{invitationId:row.id}),revision:row.revision});await load();setNotice('acesso revogado');}
    catch(error){setNotice((error as Error).message);}finally{setBusy(false);}
  }
  return <section className="mt-8" aria-label="equipe e acessos">
    <h3 className="text-[10px] tracking-widest opacity-60 mb-5">EQUIPE E ACESSOS</h3>
    <form onSubmit={save} className="space-y-3">
      <label className="block text-xs">pessoa<input className={field} value={name} onChange={event=>setName(event.target.value)} required maxLength={80} autoComplete="name" disabled={busy}/></label>
      <label className="block text-xs">e-mail Google<input className={field} type="email" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254} autoComplete="email" disabled={busy}/></label>
      <label className="block text-xs">permissão neste perfil<select className={field} value={role} onChange={event=>setRole(event.target.value as Role)} disabled={busy}><option value="viewer">leitura</option><option value="editor">edição de conteúdo</option></select></label>
      <button type="submit" disabled={busy||!data} className="min-h-11 text-sm disabled:opacity-40">[ {busy?'salvando…':'preparar acesso'} ]</button>
    </form>
    <p className="text-xs opacity-60 leading-5 my-5">O acesso vale somente para este negócio. Não permite alterar o produto PULSO.</p>
    <ul className="space-y-4" aria-label="pessoas com acesso">{data?.members.map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-xs"><div className="min-w-0"><p className="break-all">{row.name||row.email}</p>{row.name&&<p className="opacity-60 break-all">{row.email}</p>}<p className="opacity-60">{roleLabel(row.role)} · {statusLabel(row.status)}</p></div>{row.status==='active'&&<button disabled={busy} onClick={()=>void revoke(row,'member')} className="min-h-11 px-2">revogar</button>}</li>)}
    {data?.invites.filter(row=>!data.members.some(member=>member.email===row.email&&member.status==='active')).map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-xs"><div className="min-w-0"><p className="break-all">{row.email}</p><p className="opacity-60">{roleLabel(row.role)} · {statusLabel(row.status)}</p></div>{row.status==='pending'&&<button disabled={busy} onClick={()=>void revoke(row,'invite')} className="min-h-11 px-2">cancelar acesso</button>}</li>)}</ul>
    {!data&&!notice&&<p role="status" className="text-xs opacity-60">carregando acessos…</p>}
    {notice&&<p role="status" className="text-xs mt-5 leading-5">{notice}</p>}
  </section>;
}
