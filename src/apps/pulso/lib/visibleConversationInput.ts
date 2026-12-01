/** Transport-only prefixes from older requests; never mutate stored history. */
export function stripInternalContext(text: string): string {
  const blocks = [
    /^\[ORGANIZAÇÃO PROATIVA[^\]\n]*\][\s\S]*?\[\/ORGANIZAÇÃO PROATIVA\]\s*/,
    /^\[CONTEXTO VINCULADO À CONVERSA[^\]\n]*\][\s\S]*?\[FIM DO CONTEXTO VINCULADO\]\s*/,
    /^\[CONTEXTO DA TELA[^\]\n]*\][\s\S]*?\[\/CONTEXTO DA TELA\]\s*/,
  ];
  let value = text.trimStart();
  for (let pass = 0; pass < 10; pass++) {
    const before = value;
    for (const block of blocks) value = value.replace(block, '');
    if (value === before) break;
  }
  return value;
}
export function visibleConversationInput(req: {displayInput?: string; input?: string; rawInput?: string; summary?: string; title?: string}): string {
  // The authored display field is literal, even when discussing an internal marker.
  return typeof req.displayInput === 'string' ? req.displayInput
    : stripInternalContext(req.input || req.rawInput || req.summary || req.title || '');
}
