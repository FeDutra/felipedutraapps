'use client';

import React from 'react';
import { LoginScreen } from './AuthGate';

/** Explicit login, not an anonymous-to-owner token exchange. Keep LIVE mounted. */
export function PresenceAccessPanel({ onClose, onConnected }: {
  onClose: () => void;
  onConnected: () => void;
}) {
  return <section role="dialog" aria-modal="true" aria-label="conectar conta para voz"
    className="pulso-surface-glass pulso-glass-screen fixed inset-0 z-[140] overflow-y-auto p-5"
    onClick={event => event.stopPropagation()}>
    <div className="mx-auto max-w-sm pt-8 text-sm leading-relaxed">
      <button type="button" className="mb-6 text-xs" onClick={onClose}>voltar à prévia</button>
      <p>Para conversar por voz, entre com sua conta pessoal da PULSO. O acesso à prévia, sozinho, não conecta essa conta.</p>
      <p className="mt-2 opacity-60">Depois de entrar, toque novamente na orbe. Nenhuma gravação foi iniciada.</p>
    </div>
    <LoginScreen onSuccess={onConnected} />
  </section>;
}
