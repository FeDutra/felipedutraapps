/** Exit only on an entire direct utterance, never a substring or quoted example. */
export function isPresenceExit(text: string): boolean {
  const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[,.!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
  return new Set(['tchau', 'tchau lotus', 'lotus tchau', 'pode sair do modo presenca',
    'sair do modo presenca', 'lotus desligar', 'lotus pode desligar',
    'desligar modo presenca', 'encerrar modo presenca', 'pode encerrar o modo presenca']).has(normalized);
}

/** Prefer the browser's all-output acoustic reference when it explicitly supports it.
 * No half-duplex switch, speech filtering, device change or transcript retention.
 */
export async function configurePresenceEchoCancellation(track: MediaStreamTrack) {
  const capabilities = track.getCapabilities?.() as {echoCancellation?: Array<boolean | string>} | undefined;
  const allOutput = capabilities?.echoCancellation?.includes('all') === true;
  if (allOutput) {
    try { await track.applyConstraints({echoCancellation: {exact: 'all'}} as unknown as MediaTrackConstraints); }
    catch { /* Existing getUserMedia echoCancellation:true remains the fallback. */ }
  }
  const settings = track.getSettings?.() as {echoCancellation?: boolean | string; noiseSuppression?: boolean; autoGainControl?: boolean} | undefined;
  return {echoCancellation: settings?.echoCancellation ?? 'unknown',
    noiseSuppression: settings?.noiseSuppression, autoGainControl: settings?.autoGainControl};
}
