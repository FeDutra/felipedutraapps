type AssistantIdentity = {
  agentId: string;
  name: string;
  glyph?: string;
  description?: string;
};

export const AGENT_IDENTITIES: Record<string, AssistantIdentity> = {
  amago: {agentId:'amago',name:'ÂMAGO',glyph:'∴',description:'vida interior'},
  cuidado: {agentId:'cuidado',name:'CUIDADO',glyph:'◌',description:'cuidado pessoal'},
  forja: {agentId:'forja',name:'FORJA',glyph:'⚒', description: 'código' },
  ressonancia: { agentId: 'ressonancia', name: 'ECO', glyph: '≈', description: 'música' },
  main: { agentId: 'main', name: 'Lótus', description: 'coordenação' },
  designer: { agentId: 'designer', name: 'FORMA', glyph: '◇', description: 'design' },
  audiovisual: { agentId: 'audiovisual', name: 'RITMO', glyph: '≋', description: 'vídeo' },
  'engenharia-produto': { agentId: 'engenharia-produto', name: 'EIXO', glyph: '▦', description: 'organização' },
  comunicacao: { agentId: 'comunicacao', name: 'VERBO', glyph: '¶', description: 'escrita' },
  'experiencia-cliente': { agentId: 'experiencia-cliente', name: 'VÍNCULO', glyph: '∞', description: 'relações' },
  trafego: { agentId: 'trafego', name: 'VETOR', glyph: '↗', description: 'tráfego pago' },
  financeiro: { agentId: 'financeiro', name: 'LASTRO', glyph: '▪', description: 'finanças' },
  administrativo: { agentId: 'administrativo', name: 'PRUMO', glyph: '⋈', description: 'administração' },
  'social-media': { agentId: 'social-media', name: 'TRAMA', glyph: '⧉', description: 'social media' },
};

const parseAgentIdFromSessionKey = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const match = value.match(/^agent:([^:]+):/);
  return match?.[1] || null;
};

export const resolveAssistantIdentity = (
  value?: Record<string, unknown> | null,
  fallbackSessionKey?: string | null,
): AssistantIdentity => {
  const result = value?.openclawResult && typeof value.openclawResult === 'object'
    ? value.openclawResult as Record<string, unknown>
    : null;
  const meta = value?.meta && typeof value.meta === 'object'
    ? value.meta as Record<string, unknown>
    : null;
  const resultMeta = result?.meta && typeof result.meta === 'object'
    ? result.meta as Record<string, unknown>
    : null;
  const candidateIds = [
    value?.agentId,
    meta?.agentId,
    result?.agentId,
    resultMeta?.agentId,
    parseAgentIdFromSessionKey(value?.openclawSessionKey),
    parseAgentIdFromSessionKey(fallbackSessionKey),
  ];

  for (const candidate of candidateIds) {
    const canonical = candidate === 'lastro' ? 'financeiro' : candidate;
    if (typeof canonical === 'string' && AGENT_IDENTITIES[canonical]) {
      return AGENT_IDENTITIES[canonical];
    }
  }
  return AGENT_IDENTITIES.main;
};

export const getAssistantResponseText = (value: Record<string, unknown>): string => {
  const result = value.openclawResult && typeof value.openclawResult === 'object'
    ? value.openclawResult as Record<string, unknown>
    : null;
  const canonicalResponse = typeof result?.responseText === 'string' ? result.responseText : '';
  if (canonicalResponse.trim()) return canonicalResponse;

  const meta = value.meta && typeof value.meta === 'object'
    ? value.meta as Record<string, unknown>
    : null;
  const resultMeta = result?.meta && typeof result.meta === 'object'
    ? result.meta as Record<string, unknown>
    : null;
  const isStandaloneActiveMessage = value.requestType === 'active_message'
    && !meta?.originRequestId
    && !resultMeta?.originRequestId
    && !value.originRequestId;
  if (!isStandaloneActiveMessage) return '';

  if (typeof value.text === 'string') return value.text;
  if (typeof value.message === 'string') return value.message;
  return '';
};
