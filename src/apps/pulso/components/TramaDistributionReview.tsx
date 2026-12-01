'use client';
import React, {useRef, useState} from 'react';
import {tramaHandle, type TramaAsset, type TramaChannel, type TramaItem, type TramaProfile} from '../lib/trama';

type Props = {
  item: TramaItem;
  profiles: TramaProfile[];
  engine: {authenticated: boolean; channels: TramaChannel[]} | null;
  disabled: boolean;
  submitted: boolean;
  submittedVariantId?: string;
  previews: Record<string, string>;
  onReadChannels: () => Promise<void>;
  onPreview: (asset: TramaAsset) => Promise<void>;
  onSubmit: (integrationId: string, variantId: string) => Promise<unknown>;
};
const button = 'border-none bg-transparent py-2 text-xs text-white/65 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed';
const field = 'w-full bg-white/[.025] rounded-sm px-3 py-2.5 text-xs text-white/85 outline-none focus:bg-white/[.05]';
const network = (value: string) => value.trim().toLowerCase().replace(/^instagram-standalone$/, 'instagram');

// Keyed by owner/context/item/revision by the caller: a selection cannot leak to another revision.
export function TramaDistributionReview({item, profiles, engine, disabled, submitted, submittedVariantId = '', previews, onReadChannels, onPreview, onSubmit}: Props) {
  const [integration, setIntegration] = useState('');
  const [chosenVariantId, setVariantId] = useState('');
  const variantId = submitted ? submittedVariantId : chosenVariantId;
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const profile = profiles.find(p => p.id === item.profileId);
  const channels = engine?.channels.filter(c => !c.disabled && tramaHandle(c.profile || '') === profile?.handle) || [];
  const channel = channels.find(c => c.id === integration) || (channels.length === 1 ? channels[0] : undefined);
  const variants = item.variants.filter(v => channel && network(v.channel) === network(channel.identifier));
  const variant = variants.find(v => v.id === variantId);
  const selectedText = variantId ? variant?.text : item.text;
  const approved = item.approval?.revision === item.revision;
  const reason = submitted ? 'esta revisão já tem recibo · confira o resultado sem reenviar'
    : disabled ? 'salve a edição ou confira o pedido pendente antes de continuar'
    : !approved ? 'encaminhe e aprove esta revisão antes de criar o rascunho'
    : !engine ? 'consulte os canais para conferir o destino'
    : !engine.authenticated ? 'entre com sua conta em canais para acessar seus destinos'
    : !profile ? 'defina o perfil de destino na pauta'
    : !channel ? 'selecione o canal conectado correspondente ao perfil'
    : !selectedText?.trim() ? 'a versão escolhida precisa de texto'
    : '';
  async function act(action: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true; setWorking(true); setError('');
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : 'não foi possível confirmar a operação'); }
    finally { lock.current = false; setWorking(false); }
  }
  return <section aria-label="revisão da distribuição" className="py-5 space-y-4">
    <div className="flex items-center justify-between gap-4">
      <h3 className="text-sm text-white/80">revisão da distribuição</h3>
      <button className={button} disabled={working || disabled} onClick={() => void act(onReadChannels)}>conferir destinos</button>
    </div>
    <p className="text-xs text-white/50">{item.title} · revisão {item.revision}{profile ? ` · @${profile.handle}` : ' · perfil não definido'}</p>
    <label className="block text-[10px] text-white/40">canal conectado
      <select aria-label="canal conectado" className={field+' mt-2'} value={channel?.id || ''} disabled={working || disabled || submitted} onChange={e => {setIntegration(e.target.value); setVariantId('');}}>
        <option value="">selecione o destino</option>
        {channels.map(c => <option key={c.id} value={c.id}>@{tramaHandle(c.profile)} · {c.name}</option>)}
      </select>
    </label>
    <label className="block text-[10px] text-white/40">texto para este destino
      <select aria-label="texto para distribuição" className={field+' mt-2'} value={variantId} disabled={!channel || working || disabled || submitted} onChange={e => setVariantId(e.target.value)}>
        <option value="">texto principal</option>
        {variants.map((v, n) => <option key={v.id} value={v.id}>variação {n+1} · {v.channel}</option>)}
      </select>
    </label>
    <p aria-label="texto revisado para distribuição" className="text-sm text-white/75 whitespace-pre-wrap break-words leading-7">{selectedText || 'nenhum texto selecionado'}</p>
    {item.assets.map(a => <div key={a.path} className="space-y-2">
      <p className="text-xs text-white/50">{a.name} · {a.revision}</p>
      {previews[a.path+':'+a.sha256]
        // eslint-disable-next-line @next/next/no-img-element -- authenticated preview; never a public URL.
        ? <img className="max-h-64 max-w-full object-contain" alt={'imagem da distribuição: '+a.name} src={previews[a.path+':'+a.sha256]}/>
        : <button className={button} disabled={working} onClick={() => void act(() => onPreview(a))}>conferir imagem</button>}
    </div>)}
    {!item.assets.length && <p className="text-xs text-white/40">sem mídia vinculada · rascunho de texto apenas</p>}
    <p className="text-[10px] text-white/40">prévia de conteúdo · não reproduz o layout do Instagram. A data proposta não agenda este rascunho.</p>
    {reason && <p role="status" className="text-xs text-white/50">{reason}</p>}
    {error && <p role="alert" className="text-xs text-amber-100/80">{error}</p>}
    <button className={button} disabled={!!reason || working} onClick={() => void act(() => onSubmit(channel!.id, variantId))}>criar rascunho no Postiz</button>
    <p className="text-[10px] text-white/35">somente a revisão aprovada · sem agendar ou publicar</p>
  </section>;
}
