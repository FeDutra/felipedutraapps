"use client";
import {useManagedPreview} from './useManagedPreview';
import React, { useState, useEffect } from 'react';
import { previewUrl, sandboxedPage, requestRevision, type Preview, type Scope, type RevisionRequest, type MiniappEngine } from '../lib/miniappReview';
export interface MiniappReviewProps {
  sharedComposer?: boolean;
  scope: Scope;
  pages: Preview[];
  engine?: MiniappEngine;
  onRefresh?: () => void;
  readOnly?: boolean;
  notice?:string;
  initialPageId?: string;
  onRequestRevision?: (request: RevisionRequest) => Promise<{ id: string }>;
}
export function MiniappReview({ scope, pages, onRequestRevision, engine, onRefresh, readOnly, notice, initialPageId, sharedComposer }: MiniappReviewProps) {
  const [selected, setSelected] = useState(initialPageId ?? '');
  const storageKey = `pulso:mesa-revisions:${scope.workspaceId}:${scope.projectId}`;
  const [drafts, setDrafts] = useState<Record<string, {text:string;id:string}>>(() => {
    try { const saved=JSON.parse(sessionStorage.getItem(storageKey)||'{}');
      return Object.fromEntries(Object.entries(saved).filter(([,v])=>v&&typeof (v as {text:string}).text==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test((v as {id:string}).id))) as Record<string,{text:string;id:string}>;
    } catch { return {}; }
  });
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify(drafts));}catch{queueMicrotask(()=>setStatus('Rascunho disponível apenas enquanto esta revisão estiver aberta.'));}},[drafts,storageKey]);
  const visible = pages.filter(p => p.workspaceId === scope.workspaceId && p.projectId === scope.projectId);
  const page = visible.find(p => p.pageId === selected) ?? visible[0];
  let managedUrl:string|undefined;try{managedUrl=page?.html===undefined&&page?previewUrl(page.url):undefined;}catch{}
  const managed=useManagedPreview(managedUrl);
  if (!page) return <p>Nenhuma prévia disponível neste projeto.</p>;
  const draftKey = `${page.workspaceId}:${page.projectId}:${page.artifactId}:${page.version}:${page.pageId}`;
  const instruction = drafts[draftKey]?.text ?? '';
  const setInstruction = (value: string) => setDrafts(previous => ({...previous, [draftKey]: {text:value,id:crypto.randomUUID()}}));
  let url: string;
  try { if(page.html===undefined)previewUrl(page.url);url=managed?.url||''; } catch { return <p role="alert">Prévia ainda não integrada. Nenhum link externo foi aberto.</p>; }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!page || !onRequestRevision || pending) return;
    setPending(true); setStatus('');
    try {
      const request = requestRevision(page, scope, {id: drafts[draftKey].id, instruction, origin: 'preview'});
      const receipt = await onRequestRevision(request);
      if (receipt.id !== request.id) throw new Error('receipt_mismatch');
      setStatus(`Pedido registrado para ${page.pageId} · revisão ${page.version.slice(0,8)}. Aguardando execução.`); setInstruction('');
    } catch { setStatus('Pedido não confirmado. Seu texto foi preservado.'); }
    finally { setPending(false); }
  }
  return <section aria-label="Revisão do resultado" className="h-full flex flex-col gap-3 bg-transparent text-white/80 lowercase">
    <nav aria-label="Páginas do projeto" className="flex gap-4 flex-wrap">
      {visible.map(p => <button key={p.pageId} disabled={pending} aria-pressed={p.pageId === page.pageId} onClick={() => {setSelected(p.pageId); setStatus('');}}>{p.pageId}</button>)}
    </nav>
    {engine && <small>Open Design · VPS</small>}
    {onRefresh && <button onClick={onRefresh} disabled={pending || Object.values(drafts).some(value=>value.text.trim())} title="Envie seu pedido antes de atualizar a versão">Atualizar versão</button>}
    <small title={page.version}>Versão {page.version.length > 16 ? page.version.slice(0,12) : page.version}</small>
    {managed?.error?<p role="alert">não foi possível abrir esta prévia · tente atualizar</p>:null}
    {page.kind === 'video' ? <video key={url} controls src={url} className="min-h-0 flex-1" /> : page.kind === 'image' ? <img src={url} alt={page.pageId} className="min-h-0 flex-1 object-contain" /> : <iframe key={`${page.pageId}:${page.version}`} title={page.pageId} src={page.html !== undefined ? undefined : url} srcDoc={page.html !== undefined ? sandboxedPage(page.html) : undefined} sandbox="" referrerPolicy="no-referrer" className="w-full flex-1 min-h-64 border-0" />}
    {readOnly ? <p className="text-xs text-white/50">{notice||'somente consulta · a folha de estilos pode ser a atual.'}</p> : sharedComposer ? <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('pulso:compose-piece',{detail:{app:'forma',projectId:page.projectId,name:page.projectId,revision:page.version,pageId:page.pageId}}))} className="text-left text-xs text-white/65 py-3">[ ajustar {page.pageId} no composer · texto, áudio e anexos ↗ ]</button> : <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-white/[0.09] bg-white/[0.025] backdrop-blur-xl p-4">
      <label htmlFor="miniapp-instruction">Ajuste nesta peça: {page.pageId} · revisão {page.version.slice(0,8)}</label>
      <button type="button" onClick={()=>{window.dispatchEvent(new CustomEvent('pulso:compose-piece',{detail:{app:'forma',projectId:page.projectId,name:page.projectId,revision:page.version,pageId:page.pageId}}));}} className="text-left text-xs text-white/65">[ conversar sobre esta peça · áudio e anexos ↗ ]</button>
      <textarea id="miniapp-instruction" disabled={pending} value={instruction} onChange={e => setInstruction(e.target.value)} maxLength={10000} rows={3} placeholder="Descreva o ajuste desta peça. O pedido mantém projeto, peça e revisão mostrados acima." className="normal-case bg-white/[0.03] border border-white/10 outline-none focus:border-white/30 p-3 text-sm font-light" />
      <button disabled={!onRequestRevision || pending || !instruction.trim()}>{pending ? '[ registrando… ]' : '[ pedir ajuste desta peça ↗ ]'}</button>
      {!onRequestRevision && <small>Encaminhamento ao agente ainda não conectado.</small>}
      <p role="status">{status}</p>
    </form>}
  </section>;
}
