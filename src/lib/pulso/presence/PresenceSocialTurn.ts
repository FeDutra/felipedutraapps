/** Shared by routing and playback: one social-only contract, never operational permission. */
const SOCIAL_ONLY_PATTERNS = [
  /\b(?:bom dia|boa tarde|boa noite|tudo bem|como vai|como voce esta|e voce|e ai|salve salve|ate logo|ate mais)\b/g,
  /\b(?:oi|ola|obrigado|obrigada|valeu|tchau|beleza|show|perfeito|yay|yey)\b/g,
  /\blotus\b/g,
];

export function isPurelySocialTurn(text: string) {
  const input = text.toLocaleLowerCase('pt-BR').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!input) return false;
  let remainder = input;
  for (const pattern of SOCIAL_ONLY_PATTERNS) remainder = remainder.replace(pattern, ' ');
  return remainder.replace(/\s+/g, ' ').trim().length === 0;
}
