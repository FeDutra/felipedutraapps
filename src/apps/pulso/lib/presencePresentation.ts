export type PresenceSurface = 'live' | 'workspace' | 'chat';

/** Chat reading is optional; an active microphone conversation owns its own voice. */
export function isMicrophonePresence(surface: PresenceSurface) {
  return surface !== 'chat';
}

/** Enter voice beside the work already visible, without changing its send target. */
export function presenceEntrySurface(options: {
  purpose?: 'chat';
  legacyWorkspace: boolean;
  modularDesktop: boolean;
  benchVisible: boolean;
  companionVisible: boolean;
  mesaVisible: boolean;
}): PresenceSurface {
  if (options.purpose === 'chat') return 'chat';
  const visibleWork = options.benchVisible || options.companionVisible || options.mesaVisible;
  return options.legacyWorkspace || (options.modularDesktop && visibleWork) ? 'workspace' : 'live';
}

/** One voice engine; surface changes presentation only. */
export function presencePresentation(active: boolean, surface: PresenceSurface) {
  return { immersive: active && surface === 'live', compact: active && surface === 'workspace' };
}
export function workspaceOrbSize(mobile: boolean, active: boolean) {
  const scale = mobile ? (active ? 0.18 : 0.14) : (active ? 0.36 : 0.30);
  return {scale, hitSize: mobile ? (active ? 82 : 64) : (active ? 164 : 140)};
}

/** Persistent conversation is still Presence; keep the original origin in storage. */
export function isPresenceMessageOrigin(originMode?: string): boolean {
  return ['presence', 'presence_conversation', 'local_fast_path', 'quick_read'].includes(originMode || '');
}
