'use client';
import {AgentGlyph} from './AgentGlyph';
import React from 'react';
import {CenteredDock} from './CenteredDock';
import {AGENT_IDENTITIES} from '../lib/assistantIdentity';
const benches=[['ritmo','audiovisual','vídeo e movimento'],['eco','ressonancia','som e música'],['verbo','comunicacao','texto e linguagem'],['forma','designer','imagem e composição'],['forja','forja','código']] as const;
export function StudioLanding({onChoose,ready,forjaReady}:{onChoose:(id:string)=>void;ready:boolean;forjaReady:boolean}){
 return <section aria-label="entrada do Studio" data-studio-dock-revision="v0.9" className="absolute inset-0 pointer-events-none">
 <CenteredDock title="AGENTES" label="bancadas do Studio">{benches.map(([id,agent])=>{const identity=AGENT_IDENTITIES[agent];return <button key={id} disabled={!ready||(id==='forja'&&!forjaReady)} aria-label={'abrir '+identity.name} onClick={()=>onChoose(id)} className="pulso-dock-item text-white/60 hover:text-white disabled:opacity-30 transition-colors"><span aria-hidden="true" className="pulso-dock-glyph text-3xl font-light"><AgentGlyph glyph={identity.glyph}/></span><span className="pulso-dock-name text-[11px] tracking-[.17em]">{identity.name}</span><span className="pulso-dock-description text-[10px] text-white/35">{identity.description}</span></button>;})}</CenteredDock>
 </section>;
}
