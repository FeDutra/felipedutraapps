"use client";
import {AgentGlyph} from './AgentGlyph';
import React from 'react';
import {CenteredDock} from './CenteredDock';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
import {AMBIENTE_LABELS,type AmbienteView} from '../lib/ambientes';
import {benchesForAmbiente,DOCK_BENCHES,type DockBenchId} from '../lib/ambienteDocks';
export function AmbienteLanding({ambiente,onChoose,ready=true}:{ambiente:AmbienteView;ready?:boolean;onChoose:(id:DockBenchId)=>void}){
 const benches=benchesForAmbiente(ambiente);
 return <section aria-label={'entrada do '+AMBIENTE_LABELS[ambiente]} data-dock-revision="v1.0" data-ambiente-dock={ambiente} className="absolute inset-0 pointer-events-none">
 <CenteredDock title="AGENTES" label={'bancadas do '+AMBIENTE_LABELS[ambiente]} columns={benches.length}>{benches.map(id=>{const spec=DOCK_BENCHES[id],identity=AGENT_IDENTITIES[spec.agent];return <button key={id} disabled={!ready} aria-label={'abrir '+identity.name} data-bench-status={spec.status} title={spec.status==='planned'?identity.name+' · bancada em preparação':identity.name+' · '+identity.description} onClick={()=>onChoose(id)} className="pulso-dock-item text-white/60 hover:text-white disabled:opacity-30 transition-colors"><span aria-hidden="true" className="pulso-dock-glyph text-3xl font-light"><AgentGlyph glyph={identity.glyph}/></span><span className="pulso-dock-name text-[11px] tracking-[.17em]">{identity.name}</span><span className="pulso-dock-description text-[10px] text-white/35">{identity.description}</span></button>;})}</CenteredDock>
 </section>;
}
