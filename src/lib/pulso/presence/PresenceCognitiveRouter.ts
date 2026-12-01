import type { Area, PulsoContextNode } from '../../../apps/pulso/types/pulso.types';

export const PRESENCE_ROUTER_VERSION = '1.2.0-explicit-conversation';

const HOT_CONTEXT_KEY = 'pulso.presence.hot-context.v1';
const MAX_RECENT_ROUTES = 24;

const STOP_WORDS = new Set([
  'a', 'ao', 'aos', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em',
  'me', 'meu', 'minha', 'mim', 'o', 'os', 'para', 'por', 'pra', 'pro', 'que',
  'um', 'uma', 'ver', 've', 'olha', 'olhada', 'lotus', 'como', 'esta', 'ta',
  'estao', 'anda', 'andando', 'situacao',
]);

const SESSION_ALIASES: Record<string, string[]> = {
  sistema_pulso: ['pulso'],
  sistema_infraestrutura: ['infraestrutura', 'servidor', 'vps'],
  sistema_openclaw_agentes: ['openclaw', 'agentes', 'agente'],
  trabalho_modu: ['modu'],
  trabalho_despertar: ['despertar'],
  casa_construcao: ['construcao', 'obra', 'reforma da casa'],
  casa_horta: ['horta'],
  familia_escola_guayi: ['guayi', 'escola guayi'],
  criacao_producao_autoral: ['producao autoral', 'obra autoral', 'minha obra'],
  livre_geral: ['geral'],
  global_estrada: ['estrada'],
};

export interface PresenceRouteTrace {
  contextId: string;
  areaId: string;
  confidence: number;
  at: number;
}

export interface PresenceHotContext {
  version: 1;
  routerVersion: string;
  updatedAt: number;
  sessions: Array<{
    contextId: string;
    areaId: string;
    label: string;
    openclawSessionKey: string;
  }>;
  areas: Array<{ id: string; name: string }>;
  recentRoutes: PresenceRouteTrace[];
}

export interface PresenceRoutingDecision {
  target: PulsoContextNode;
  switched: boolean;
  confidence: number;
  reason: string;
  matchedTerms: string[];
  routerVersion: string;
  decidedAtMs: number;
  durationMs: number;
}

export interface PresenceRoutingInput {
  utterance: string;
  activeContext: PulsoContextNode;
  sessions: PulsoContextNode[];
  areas: Area[];
  hotContext?: PresenceHotContext | null;
}

function normalize(value: string) {
  return value
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeReadStorage(): PresenceHotContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOT_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PresenceHotContext;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function safeWriteStorage(value: PresenceHotContext) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOT_CONTEXT_KEY, JSON.stringify(value));
  } catch {
    // O cache é uma otimização descartável; nunca pode bloquear a Presença.
  }
}

export function readPresenceHotContext() {
  return safeReadStorage();
}

export function refreshPresenceHotContext(
  sessions: PulsoContextNode[],
  areas: Area[],
  route?: PresenceRouteTrace
) {
  const previous = safeReadStorage();
  const recentRoutes = route
    ? [route, ...(previous?.recentRoutes || []).filter(item => item.contextId !== route.contextId)].slice(0, MAX_RECENT_ROUTES)
    : (previous?.recentRoutes || []).slice(0, MAX_RECENT_ROUTES);

  const next: PresenceHotContext = {
    version: 1,
    routerVersion: PRESENCE_ROUTER_VERSION,
    updatedAt: Date.now(),
    sessions: sessions
      .filter(session => !session.archived)
      .map(session => ({
        contextId: session.contextId,
        areaId: session.areaId,
        label: session.label,
        openclawSessionKey: session.openclawSessionKey,
      })),
    areas: areas.map(area => ({ id: area.id, name: area.name })),
    recentRoutes,
  };

  safeWriteStorage(next);
  return next;
}

function phrasesForSession(session: PulsoContextNode) {
  return Array.from(new Set([
    normalize(session.label),
    normalize(session.subareaId || ''),
    normalize(session.contextId),
    ...(SESSION_ALIASES[session.contextId] || []).map(normalize),
  ].filter(phrase => Boolean(phrase) && !STOP_WORDS.has(phrase))));
}

/** Mentioning a subject never changes the conversation. Navigation is explicit. */
export function routePresenceIntent(input: PresenceRoutingInput): PresenceRoutingDecision {
  const startedAt = performance.now();
  const utterance = normalize(input.utterance);
  const command = utterance.match(/^(?:lotus )?(?:por favor )?(?:mude|muda|troque|troca|va|vamos|abra|abre)(?: me)? (?:para |pra |pro |a |o )?(?:a |o )?(?:sessao|conversa|chat) (.+?)(?: por favor)?$/);
  const matches = command ? input.sessions.filter(session => !session.archived
    && phrasesForSession(session).includes(command[1])) : [];
  const target = matches.length === 1 ? matches[0] : input.activeContext;
  return {
    target,
    switched: target.contextId !== input.activeContext.contextId,
    confidence: matches.length === 1 ? 1 : 0,
    reason: matches.length === 1 ? 'mudança explícita de conversa' : 'sessão selecionada preservada; assunto não é destino',
    matchedTerms: matches.length === 1 ? [command![1]] : [],
    routerVersion: PRESENCE_ROUTER_VERSION,
    decidedAtMs: Date.now(),
    durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
  };
}
