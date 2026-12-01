'use client';
import React from 'react';

/** A leftward drag belongs only to LIVE, never to the bench under it.
 * Text, controls, orb dragging and horizontal scrollers keep their own gestures.
 */
export function useLiveDismissGesture(enabled: boolean, dismiss: () => void) {
  const start = React.useRef<{id:number;x:number;y:number}|null>(null);
  return {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      if (!enabled || !event.isPrimary || event.button !== 0 || target.closest('button,a,input,textarea,select,[contenteditable="true"],[data-message-id],pre,[data-live-no-swipe]')) return;
      start.current = {id:event.pointerId,x:event.clientX,y:event.clientY};
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      const point = start.current;
      if (!point || point.id !== event.pointerId) return;
      const dx = event.clientX-point.x,dy=event.clientY-point.y;
      if (Math.abs(dy)>30) { start.current=null; return; }
      if (dx < -80 && Math.abs(dx)>Math.abs(dy)*2.5) {
        start.current=null; event.preventDefault(); dismiss();
      }
    },
    onPointerUp: () => { start.current=null; },
    onPointerCancel: () => { start.current=null; },
  };
}
