'use client';
import React from 'react';
import { AMBIENTES, AMBIENTE_LABELS, type AmbienteId, type AmbienteView } from '../lib/ambientes';
import { capabilitiesFor } from '../lib/ambienteCapabilities';

interface Props {
  view: AmbienteView;
  onChange: (view: AmbienteView) => void;
  sessionLabel: string;
  memberships: AmbienteId[];
  onMembershipsChange: (ids: AmbienteId[]) => Promise<void>;
}

export function AmbienteControls({ view, onChange, sessionLabel, memberships, onMembershipsChange }: Props) {
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const control = 'border-none bg-transparent p-0 text-left text-[10px] font-light tracking-[0.12em] text-[#fbf9f5]/45 hover:text-white cursor-pointer disabled:opacity-30';
  return <section className="flex flex-col gap-4" aria-label="Ambientes">
    <span className="text-[8px] tracking-[0.18em] text-white/25 uppercase">conversa · {sessionLabel}</span>
    <div className="flex flex-wrap gap-x-4 gap-y-3" role="group" aria-label="Ambientes da conversa">
      {AMBIENTES.map(id => <button key={id} type="button" className={control} disabled={saving} aria-pressed={memberships.includes(id)} onClick={async () => {
        setSaving(true); setError('');
        try { await onMembershipsChange(memberships.includes(id) ? memberships.filter(item => item !== id) : [...memberships, id]); }
        catch { setError('Não foi possível salvar. As associações anteriores foram mantidas.'); }
        finally { setSaving(false); }
      }}>{memberships.includes(id) ? '✓ ' : '+ '}{AMBIENTE_LABELS[id]}</button>)}
    </div>
    {error && <p role="alert" className="text-[10px] text-rose-200/70">{error}</p>}
    {saving && <span role="status" className="text-[9px] text-white/30">salvando…</span>}
    <details className="text-[10px] font-light text-white/40">
      <summary className="cursor-pointer tracking-[0.12em]">capacidades deste Ambiente</summary>
      <ul className="mt-4 space-y-3 list-none p-0" aria-label="Registro de capacidades">
        {capabilitiesFor(view).map(capability => <li key={capability.id}>
          <span>{capability.label}</span>
          <span className="block mt-1 text-[9px] text-white/25">{capability.state === 'surface-ready' ? 'superfície existente' : 'integração na PULSO pendente'}{capability.engine ? ` · ${capability.engine}` : ''}</span>
        </li>)}
      </ul>
    </details>
  </section>;
}
