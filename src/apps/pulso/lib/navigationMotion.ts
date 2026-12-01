'use client';
import React from 'react';
import { flushSync } from 'react-dom';

/** One finite out → commit → in transaction for the shell and its portals.
 * Queued navigation is committed only at opacity zero. No continuous RAF,
 * no screenshots, no remount of editors, and no animation of backdrop blur.
 */
export const NAVIGATION_MOTION = { exitMs: 340, enterMs: 460, blurPx: 4 };
let pending: (() => void)[] = [];
let running = false;
export const navigationIsCommitting = () => typeof document !== 'undefined' && document.body.dataset.pulsoNavigationPhase === 'commit';

async function phase(name: 'leaving' | 'entering', duration: number, root: HTMLElement) {
  // Listen to the painted CSS animation without getAnimations(): that query
  // synchronously flushes the style tree of a long conversation.
  await new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(contingency);
      root.removeEventListener('animationend', ended);
      root.removeEventListener('animationcancel', ended);
      resolve();
    };
    const ended = (event: AnimationEvent) => {
      if (event.target === root && event.animationName === `pulso-navigation-${name}`) finish();
    };
    // Recovery only for detached/hidden surfaces or a lost animation event.
    // Normal navigation always completes from animationend, never this timer.
    const contingency = setTimeout(finish, Math.max(8000, duration * 10));
    root.addEventListener('animationend', ended);
    root.addEventListener('animationcancel', ended);
    document.body.dataset.pulsoNavigationPhase = name;
  });
}

export function navigatePulso(change: () => void) {
  const root = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('[data-pulso-navigation-root]');
  if (!root || navigationIsCommitting()) { change(); return; }
  pending.push(change);
  if (running) return;
  running = true;
  void (async () => {
    try {
      while (pending.length) {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) await phase('leaving', NAVIGATION_MOTION.exitMs, root);
        const handoffStarted = performance.now();
        document.body.dataset.pulsoNavigationPhase = 'commit';
        flushSync(() => { const batch = pending; pending = []; batch.forEach(apply => apply()); });
        const commitMs = performance.now()-handoffStarted;
        // React layout effects run in flushSync. Enter in the SAME task:
        // two RAFs here produced a visibly empty pause on a heavy conversation.
        // Focus restoration runs after entry begins, never on the dark handoff.
        const entering = reduced ? Promise.resolve() : phase('entering', NAVIGATION_MOTION.enterMs, root);
        window.dispatchEvent(new CustomEvent('pulso:navigation-timing', {detail:{handoffMs:performance.now()-handoffStarted, commitMs, ...NAVIGATION_MOTION}}));
        window.dispatchEvent(new Event('pulso:navigation-committed'));
        await entering;
      }
    } finally {
      delete document.body.dataset.pulsoNavigationPhase;
      running = false;
    }
  })();
}

export function useNavigationState<T>(initial: T | (() => T)) {
  const [value, setValue] = React.useState(initial);
  const latest = React.useRef(value);
  React.useLayoutEffect(() => { latest.current = value; }, [value]);
  const set = React.useCallback<React.Dispatch<React.SetStateAction<T>>>(next => {
    // Resolve pending values as well: close then reopen within one fade is valid.
    const resolved = typeof next === 'function' ? (next as (old: T) => T)(latest.current) : next;
    if (Object.is(resolved, latest.current)) return;
    latest.current = resolved;
    navigatePulso(() => setValue(resolved));
  }, []);
  return [value, set] as const;
}
