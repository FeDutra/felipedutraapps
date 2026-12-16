/** One subscription owns exactly one mounted profile/environment. */
export function createSessionSubscriptionLifetime() {
  let closed = false;
  let unsubscribe: (() => void) | undefined;
  return {
    isActive: () => !closed,
    attach(stop: () => void) {
      if (closed) stop();
      else unsubscribe = stop;
    },
    close() {
      if (closed) return;
      closed = true;
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}
