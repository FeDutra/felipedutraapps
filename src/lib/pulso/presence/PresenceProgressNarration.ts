export interface PresenceProgressSource {
  id?: string;
  requestType?: string;
  text?: string;
  message?: string;
  meta?: { phase?: string; originRequestId?: string };
}

/** Only human-facing operational commentary, never lifecycle/thinking/heartbeat. */
export function presenceProgressNarration(source: PresenceProgressSource) {
  if (source.requestType !== 'progress_update' || source.meta?.phase !== 'commentary') return null;
  const requestId = source.meta.originRequestId;
  const text = (source.text || source.message || '').trim();
  if (!requestId || !source.id || !text) return null;
  if (/^(?:model|thinking|writing|start|end|finishing)$/i.test(text) || /^sinal de vida\s*:/i.test(text)) return null;
  // Infrastructure and document payloads aren't a spoken operational update.
  if (/<(?:pulso-task|pulso-doc)\b|toolCall|toolResult|custom_tool_call_output/.test(text)) return null;
  return {requestId, text, key: `${source.id}:${text}`};
}
