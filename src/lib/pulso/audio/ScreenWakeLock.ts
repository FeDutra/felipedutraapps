/** One screen lease per document, shared by independent voice/media consumers.
 * This prevents idle dimming only: browser/OS may revoke it or suspend hidden tabs.
 */
export type ScreenWakeStatus = 'idle' | 'requesting' | 'active' | 'hidden' | 'unsupported' | 'denied' | 'released';
export interface ScreenWakeSentinel {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void, options?: {once?: boolean}): void;
}
export interface ScreenWakeEnvironment {
  supported(): boolean;
  visible(): boolean;
  request(): Promise<ScreenWakeSentinel>;
  listen(listener: () => void): () => void;
}
export class ScreenWakeLock {
  private owners = new Set<symbol>();
  private listeners = new Set<() => void>();
  private sentinel: ScreenWakeSentinel | null = null;
  private pending: Promise<void> | null = null;
  private generation = 0;
  private recoveries = 1;
  private unlisten: (() => void) | null = null;
  private status: ScreenWakeStatus = 'idle';
  constructor(private environment: ScreenWakeEnvironment) {}
  getSnapshot = (): ScreenWakeStatus => this.status;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private setStatus(status: ScreenWakeStatus) {
    if (this.status === status) return;
    this.status = status;
    this.listeners.forEach(listener => listener());
  }
  acquire(): () => void {
    const owner = Symbol('voice');
    this.owners.add(owner);
    if (this.owners.size === 1) {
      this.recoveries = 1;
      this.unlisten = this.environment.listen(this.onVisibility);
      void this.ensure();
    }
    return () => {
      if (!this.owners.delete(owner) || this.owners.size) return;
      this.unlisten?.(); this.unlisten = null;
      this.invalidate();
      this.setStatus('idle');
    };
  }
  retry = () => {
    if (!this.owners.size) return;
    this.recoveries = 1;
    void this.ensure();
  };
  private onVisibility = () => {
    if (!this.environment.visible()) {
      this.invalidate(); this.setStatus('hidden');
    } else {
      this.recoveries = 1;
      void this.ensure();
    }
  };
  private invalidate() {
    this.generation++;
    const old = this.sentinel; this.sentinel = null;
    if (old && !old.released) void old.release().catch(() => {});
  }
  private async ensure(): Promise<void> {
    if (!this.owners.size) return;
    if (!this.environment.visible()) { this.setStatus('hidden'); return; }
    if (!this.environment.supported()) { this.setStatus('unsupported'); return; }
    if (this.sentinel && !this.sentinel.released) { this.setStatus('active'); return; }
    if (this.pending) return;
    const generation = this.generation;
    this.setStatus('requesting');
    // Promise boundary also handles synchronous browser/policy exceptions.
    this.pending = Promise.resolve().then(() => this.environment.request()).then(sentinel => {
      if (generation !== this.generation || !this.owners.size || !this.environment.visible()) {
        if (!sentinel.released) void sentinel.release().catch(() => {});
        return;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.sentinel !== sentinel) return;
        this.sentinel = null;
        if (!this.owners.size) return;
        if (!this.environment.visible()) { this.setStatus('hidden'); return; }
        this.setStatus('released');
        // One recovery per lifecycle/gesture, never a retry loop against OS policy.
        if (this.recoveries-- > 0) void Promise.resolve().then(() => this.ensure());
      }, {once: true});
      this.setStatus(sentinel.released ? 'released' : 'active');
    }).catch(() => {
      if (generation === this.generation && this.owners.size) this.setStatus('denied');
    }).finally(() => {
      this.pending = null;
      // A previous async request can finish after hide/show or stop/start.
      if (generation !== this.generation && this.owners.size && this.environment.visible()) void this.ensure();
    });
    await this.pending;
  }
}
let singleton: ScreenWakeLock | null = null;
export function screenWakeLock(): ScreenWakeLock {
  if (!singleton) singleton = new ScreenWakeLock({
    supported: () => typeof navigator !== 'undefined' && typeof navigator.wakeLock?.request === 'function' && window.isSecureContext,
    visible: () => typeof document !== 'undefined' && document.visibilityState === 'visible',
    request: () => navigator.wakeLock.request('screen'),
    listen: listener => {
      document.addEventListener('visibilitychange', listener);
      window.addEventListener('pageshow', listener);
      window.addEventListener('pagehide', listener);
      return () => {
        document.removeEventListener('visibilitychange', listener);
        window.removeEventListener('pageshow', listener);
        window.removeEventListener('pagehide', listener);
      };
    }
  });
  return singleton;
}
/** Also works with detached Audio elements (TTS), which do not bubble to document. */
export function keepScreenAwakeForMedia(media: HTMLMediaElement): () => void {
  let release: (() => void) | null = null;
  const stop = () => { release?.(); release = null; };
  const play = () => { if (!media.paused && !media.ended && !release) release = screenWakeLock().acquire(); };
  media.addEventListener('playing', play);
  const stops = ['pause', 'ended', 'emptied', 'error'];
  stops.forEach(event => media.addEventListener(event, stop));
  if (!media.paused && media.readyState >= 3) play();
  return () => {
    stop(); media.removeEventListener('playing', play);
    stops.forEach(event => media.removeEventListener(event, stop));
  };
}
