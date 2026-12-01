export interface PresenceMesaArtifact {
  kind?: 'response';
  id: string;
  title: string;
  content: string;
  contextId?: string;
}

import {parsePulsoDocument,presenceResult} from '../../../apps/pulso/lib/presenceResult';

function normalize(value: string) {
  return value
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isMesaDismissUtterance(input: string) {
  const text = normalize(input);
  if (!text) return false;

  if (/^(obrigado|obrigada|valeu|perfeito|beleza)$/.test(text)) return true;

  const asksToClose = /\b(fecha|fechar|feche|recolhe|recolher|recolha|some|tirar|tira|guarda|guardar|esconde|esconder)\b/.test(text);
  const namesSurface = /\b(mesa|lateral|painel|tela|resumo|analise|resultado|isso|ela)\b/.test(text);
  const asksToCenter = /\b(volta|voltar|retorna|retornar)\b/.test(text) && /\b(centro|lótus|lotus)\b/.test(text);

  return (asksToClose && namesSurface) || asksToCenter;
}

export function shouldOpenPresenceMesa(resultText:string) { return presenceResult(resultText).kind==='document'; }
export function shouldSurfacePresenceResult(resultText:string) { return presenceResult(resultText).kind!=='message'; }

export function createPresenceMesaArtifact(args: {
  requestId: string;
  resultText: string;
  contextId?: string;
  areaName?: string;
  sessionLabel?: string;
}): PresenceMesaArtifact {
  const document = parsePulsoDocument(args.resultText,args.contextId).artifact;
  if (document) {
    return {
      id: document.id,
      title: document.title,
      content: document.content,
      contextId: args.contextId,
    };
  }

  const subject = args.areaName || args.sessionLabel || 'Leitura da Lótus';
  return {
    kind: 'response',
    id: `result-${args.requestId}`,
    title: `${subject.toLocaleUpperCase('pt-BR')} · leitura`,
    content: args.resultText.trim(),
    contextId: args.contextId,
  };
}
