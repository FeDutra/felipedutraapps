import { areaInAmbiente } from './areaAmbientes';
import { isAmbiente, normalizeAmbientes, type AmbienteView } from './ambientes';
type Conversation = { contextId: string; areaId?: string; ambienteIds?: unknown; lastActivatedAt?: unknown; lastMessageAt?: unknown; updatedAt?: unknown };
type Area = { id: string; ambienteIds?: unknown };
function time(value: unknown): number {
  if (value && typeof (value as {toDate?: unknown}).toDate === 'function') return (value as {toDate:()=>Date}).toDate().getTime();
  const n = value instanceof Date ? value.getTime() : typeof value === 'string' || typeof value === 'number' ? new Date(value).getTime() : 0;
  return Number.isFinite(n) ? n : 0;
}
/** An explicit remembered conversation wins over incomplete area hydration.
 * Archival/deletion is handled by the caller's live session inventory. */
export function restoreAmbienteSession<T extends Conversation>(sessions: T[], view: AmbienteView, savedId: string | null | undefined, areas: Area[]): T | undefined {
  const remembered = sessions.find(s => s.contextId === savedId && s.contextId !== 'loading');
  if (remembered) return remembered;
  const candidates = sessions.filter(s => s.contextId !== 'loading' && (s.contextId === 'pulso_' + view || (isAmbiente(view) && normalizeAmbientes(s.ambienteIds).includes(view)) || areaInAmbiente(areas.find(a => a.id === s.areaId) || {id:s.areaId || ''}, view)));
  return [...candidates].sort((a,b) => (time(b.lastActivatedAt) || time(b.lastMessageAt) || time(b.updatedAt)) - (time(a.lastActivatedAt) || time(a.lastMessageAt) || time(a.updatedAt)))[0];
}
