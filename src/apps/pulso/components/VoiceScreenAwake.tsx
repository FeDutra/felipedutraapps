'use client';
import {useEffect, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {screenWakeLock, keepScreenAwakeForMedia, type ScreenWakeStatus} from '@/lib/pulso/audio/ScreenWakeLock';
const idle = (): ScreenWakeStatus => 'idle';
/** Shared by LIVE, split, MESA and Presence. Never owns microphone/playback state. */
export function VoiceScreenAwake({active}: {active: boolean}) {
  const lock = screenWakeLock();
  const status = useSyncExternalStore(lock.subscribe, lock.getSnapshot, idle);
  useEffect(() => active ? lock.acquire() : undefined, [active, lock]);
  useEffect(() => {
    const media = new Map<HTMLMediaElement, () => void>();
    const track = (element: HTMLMediaElement) => {
      if (!media.has(element)) media.set(element, keepScreenAwakeForMedia(element));
    };
    const onPlaying = (event: Event) => { if (event.target instanceof HTMLMediaElement) track(event.target); };
    document.addEventListener('playing', onPlaying, true);
    document.querySelectorAll('audio,video').forEach(element => track(element as HTMLMediaElement));
    const observer = new MutationObserver(() => {
      media.forEach((dispose, element) => { if (!element.isConnected) { dispose(); media.delete(element); } });
    });
    observer.observe(document.body, {childList: true, subtree: true});
    return () => {
      document.removeEventListener('playing', onPlaying, true);
      observer.disconnect(); media.forEach(dispose => dispose());
    };
  }, []);
  // Native desktop already has its own sleep assertion. Do not claim web failure there.
  if (typeof window === 'undefined' || '__TAURI_INTERNALS__' in window || !['unsupported','denied','released'].includes(status)) return null;
  const message = status === 'unsupported'
    ? 'este navegador não oferece tela ativa · ela pode apagar durante o áudio'
    : 'não foi possível manter a tela acesa · o navegador pode apagá-la';
  return createPortal(<aside data-voice-screen-status={status} role="status" aria-live="polite" className="fixed z-[150] bottom-[calc(env(safe-area-inset-bottom)+7rem)] left-4 right-4 md:left-auto md:right-6 md:max-w-sm text-xs leading-relaxed" style={{color:'rgb(var(--pulso-ink-rgb, 251 249 245))'}} onClick={event=>event.stopPropagation()}>
    <p className="px-3 py-2" style={{background:'rgb(var(--pulso-surface-rgb, 21 21 21) / .72)',backdropFilter:'blur(12px)',WebkitBackdropFilter:'blur(12px)'}}>{message}{status!=='unsupported'&&<button type="button" onClick={lock.retry} className="block min-h-11 underline underline-offset-4">tentar manter acesa</button>}</p>
  </aside>, document.body);
}
