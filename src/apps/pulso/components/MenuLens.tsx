'use client';

import React from 'react';
import { createPortal } from 'react-dom';

/** One reading layer for menus, detached from the shell's backdrop roots. */
export function MenuLens({ label, onClose, children, align = 'start', className = '' }: {
  label: string; onClose: () => void; children: React.ReactNode;
  align?: 'start' | 'end'; className?: string;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    root.current?.focus();
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  if (typeof document === 'undefined') return null;
  return createPortal(<div ref={root} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
    // Keep both properties through CSS optimization (which drops the standard alias).
    style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
    data-menu-lens="v1"
    className={`pulso-menu-lens fixed inset-0 z-[150] overflow-y-auto overscroll-contain px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col text-left outline-none ${align === 'end' ? 'items-end' : 'items-start'} ${className}`}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key !== 'Tab') return;
      const nodes = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled),summary,input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]') || []).filter(n => n.getClientRects().length);
      const first = nodes[0], last = nodes.at(-1);
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { e.preventDefault(); first.focus(); }
    }}>
    {children}
  </div>, document.body);
}
