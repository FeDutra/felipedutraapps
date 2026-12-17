import {projectVerboDocumentLinks} from './verboDocumentDelivery';
import { parsePulsoDocument, PRESENCE_NAV_PATTERN, EIXO_DESTINATION_PATTERN } from './presenceResult';

/** View-only projection. Never modify canonical requests or interpret prose as actions. */
export function toRenderableConversationText(value: unknown): string {
  if (typeof value !== 'string') return '';
  let text = value;
  // Exact protocol envelopes only: ordinary JSON, code and authored text survive.
  for (const tag of ['context', 'task', 'edit']) {
    text = text.replace(new RegExp(`<pulso-${tag}\\b[^>]*>[\\s\\S]*?(?:<\\/pulso-${tag}\\s*>|$)`, 'gi'), '');
    text = text.replace(new RegExp(`&lt;pulso-${tag}\\b[\\s\\S]*?&gt;[\\s\\S]*?(?:&lt;\\/pulso-${tag}\\s*&gt;|$)`, 'gi'), '');
    text = text.replace(new RegExp(`<pulso-${tag}\\b[^>]*$`, 'gi'), '');
  }
  text = text.replace(/^\s*\[chat\.history omitted: message too large\]\s*$/gim, '');
  return text.trim();
}

/** Clipboard / spoken text: keep author labels, URLs and document contents, not wire tags. */
export function humanMessageText(value: string): string {
  const text = toRenderableConversationText(value);
  const { displayText, artifact } = parsePulsoDocument(text);
  return projectVerboDocumentLinks([displayText, artifact?.content].filter(Boolean).join('\n\n'))
    .replace(PRESENCE_NAV_PATTERN, (_, bench, _sourceId, title) => title || bench.toUpperCase())
    .replace(EIXO_DESTINATION_PATTERN, '')
    .replace(/<pulso-care\s+[^>]*\/>/g,'registro no CUIDADO')
    .replace(/<pulso-chatbotx\s+[^>]*\/>/g,'fluxo de conversa no VÍNCULO')
    .replace(/<pulso-question\b[^>]*>([\s\S]*?)<\/pulso-question>/g, '$1')
    .replace(/<pulso-question\b[^>]*\/>/g, '').trim();
}
