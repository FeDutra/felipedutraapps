'use client';
import React from 'react';

/** Stable event identity without capturing an old session, draft or target. */
export function useLatestCallback<Args extends unknown[], Result>(handler: (...args: Args) => Result) {
  const latest = React.useRef(handler);
  React.useLayoutEffect(() => { latest.current = handler; }, [handler]);
  return React.useCallback((...args: Args) => latest.current(...args), []);
}
