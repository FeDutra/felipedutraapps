import { classifyPresenceWork, normalizePresenceUtterance } from './PresenceWorkRouter';

/** Safety net for an operational request answered with a promise but no tool.
 * The original human request, never the provider's proposed action, is forwarded
 * to the canonical executor. This grants no new authorization.
 */
export function hasUnfulfilledWorkCommitment(userText: string, assistantText: string): boolean {
  if (classifyPresenceWork(userText).kind !== 'deep_work') return false;
  return assistantText.split(/[.!?;\n]+/).some(sentence => {
    const text = normalizePresenceUtterance(sentence);
    // Hypotheses, offers and refusals remain conversation, not admissions.
    if (/\b(?:se|caso|nao|poderia|posso|gostaria)\b/.test(text)) return false;
    return /\b(?:vou|vamos) (?:agora |ja )?(?:organizar|preparar|criar|registrar|vincular|preencher|atualizar|corrigir|implementar|pesquisar|buscar|verificar|consultar|executar|fazer|montar|salvar|documentar|integrar|analisar|revisar|enviar|publicar|apagar)\b/.test(text);
  });
}
