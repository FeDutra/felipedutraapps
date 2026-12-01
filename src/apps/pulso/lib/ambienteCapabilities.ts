import { AMBIENTES, normalizeAmbientes, type AmbienteId, type AmbienteMembership, type AmbienteView } from './ambientes';

export type CapabilityState = 'surface-ready' | 'adapter-pending';
export interface AmbienteCapability {
  id: string;
  label: string;
  ambientes: readonly AmbienteId[];
  surface: 'panel' | 'mesa' | 'workspace';
  state: CapabilityState;
  route?: string;
  engine?: string;
}

// Surface readiness does not assert provider connectivity or permission to act.
// A shared capability has one ID, even when shown in several Ambientes.
export const AMBIENTE_CAPABILITIES: readonly AmbienteCapability[] = [
  { id: 'tasks', label: 'Tarefas', ambientes: ['business', 'self', 'home'], surface: 'panel', state: 'surface-ready', route: '/pulso/tarefas' },
  { id: 'email', label: 'E-mail', ambientes: ['business', 'self', 'out'], surface: 'panel', state: 'surface-ready', route: '/pulso/email' },
  { id: 'people', label: 'Pessoas', ambientes: ['business', 'self'], surface: 'panel', state: 'adapter-pending' },
  { id: 'crm', label: 'CRM', ambientes: ['business'], surface: 'panel', state: 'adapter-pending', engine: 'Twenty' },
  { id: 'whatsapp', label: 'WhatsApp', ambientes: ['business', 'self', 'out'], surface: 'panel', state: 'adapter-pending', engine: 'WACLI / provedor de atendimento' },
  { id: 'pages', label: 'Landing Pages', ambientes: ['business', 'studio'], surface: 'mesa', state: 'adapter-pending', engine: 'Open Design' },
  { id: 'atelier', label: 'Ateliê', ambientes: ['studio'], surface: 'workspace', state: 'surface-ready' },
  { id: 'audio', label: 'ECO', ambientes: ['studio'], surface: 'mesa', state: 'adapter-pending', engine: 'SoundCraft' },
  { id: 'video', label: 'Vídeo', ambientes: ['studio', 'business'], surface: 'mesa', state: 'adapter-pending', engine: 'FilmCraft / Remotion / fornecedores externos' },
];

export function capabilitiesFor(view: AmbienteView): AmbienteCapability[] {
  return AMBIENTE_CAPABILITIES.filter(capability => view === 'principal' || capability.ambientes.includes(view));
}

export function buildAmbienteContext(session: AmbienteMembership, view: AmbienteView) {
  const sessionAmbientes = normalizeAmbientes(session.ambienteIds);
  return {
    schemaVersion: 1 as const,
    view,
    sessionAmbientes,
    ...(session.originAmbiente && AMBIENTES.includes(session.originAmbiente) ? { originAmbiente: session.originAmbiente } : {}),
    relation: view === 'principal' ? 'aggregate' : sessionAmbientes.includes(view) ? 'inside' : 'outside',
    capabilityIds: capabilitiesFor(view).map(capability => capability.id),
    scope: 'relevance-only' as const,
  };
}
