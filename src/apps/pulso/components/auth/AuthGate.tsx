'use client';

import React from 'react';
import { User } from 'firebase/auth';
import { authService } from '../../../../shared/services/authService';
import { isFirebaseConfigured } from '../../../../shared/lib/firebase/client';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import './auth-entry.css';

/**
 * @file AuthGate.tsx
 * @description A security wrapper that enforces authentication when in Firestore mode.
 */

export const AuthGate = ({ children }: { children: React.ReactNode }) => {
  const privatePreview = process.env.NEXT_PUBLIC_PULSO_BUSINESS_WEB === '1' && process.env.NODE_ENV === 'development';
  const [previewError, setPreviewError] = React.useState(false);
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [isFirestore, setIsFirestore] = React.useState(false);
  const [hasConfig, setHasConfig] = React.useState(true);
  const isBrowserSurface = React.useSyncExternalStore(
    React.useCallback(() => () => undefined, []),
    React.useCallback(() => new URLSearchParams(window.location.search).get('surface') === 'pulso-browser-contextual', []),
    React.useCallback(() => false, []),
  );

  React.useEffect(() => {
    // Check if we are in firestore mode
    const mode = process.env.NEXT_PUBLIC_PULSO_DATA_MODE;
    const isFS = mode === 'firestore';
    
    // Check for temporary bypass via URL
    const searchParams = new URLSearchParams(window.location.search);
    const bypass = searchParams.get('bypass') === 'true' && process.env.NEXT_PUBLIC_PULSO_BUSINESS_WEB !== '1';
    
    setIsFirestore(isFS && !bypass);
    setHasConfig(isFirebaseConfigured);

    if ((!isFirebaseConfigured && isFS) || bypass) {
      setLoading(false);
      return;
    }

    const unsubscribe = authService.onAuthStateChange((u) => {
      setUser(u);
      setLoading(false);
    });

    if (privatePreview) {
      void authService.ensurePrivatePreviewAuthReady().catch(() => setPreviewError(true));
    }
    return () => unsubscribe();
  }, []);

  if (privatePreview) {
    if (user) return <>{children}</>;
    return <BrowserAuthState
      label={previewError ? 'Não foi possível abrir a prévia. Seu material foi preservado.' : 'Abrindo prévia privada…'}
      action={previewError ? 'tentar novamente' : undefined}
      onAction={previewError ? () => {
        setPreviewError(false);
        void authService.ensurePrivatePreviewAuthReady().catch(() => setPreviewError(true));
      } : undefined}
    />;
  }

  // If in mock mode or loading is still happening, we might just bypass or show loader
  if (!isFirestore) {
    return <>{children}</>;
  }

  if (loading) {
    if (isBrowserSurface) {
      return <BrowserAuthState label="lótus · sintonizando sessão" />;
    }
    return (
      <div className="theme-her min-h-screen overflow-hidden" aria-label="Abrindo Pulso" />
    );
  }

  // If in Firestore mode but no config, show error screen
  if (isFirestore && !hasConfig) {
    return <ConfigErrorScreen />;
  }

  // If in Firestore mode and no user or anonymous user, show login screen
  if (!user || user.isAnonymous) {
    return <LoginScreen compact={isBrowserSurface} />;
  }

  // Authenticated
  return <>{children}</>;
};

const checkIsTauri = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'tauri:' ||
    window.location.protocol === 'file:' ||
    !!(window as any).__TAURI__ ||
    !!(window as any).__TAURI_INTERNALS__
  );
};

const BrowserAuthState = ({ label, action, onAction, disabled = false, error }: { label: string; action?: string; onAction?: () => void; disabled?: boolean; error?: string }) => (
  <main className="pulso-auth-entry pulso-auth-compact" data-auth-entry="white-v1">
    <div className="pulso-auth-content">
      <p className="pulso-auth-wordmark">PULSO</p>
      <p className="pulso-auth-status" role="status">{label}</p>
      {action && onAction && <button type="button" onClick={onAction} disabled={disabled} className="pulso-auth-button"><span>{action}</span><ArrowRight size={18} strokeWidth={1.25} aria-hidden="true"/></button>}
      {error && <p className="pulso-auth-error" role="alert">{error}</p>}
    </div>
  </main>
);

function loginError(error: unknown): string {
  const code = (error as {code?: string})?.code;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'entrada cancelada · você pode tentar novamente';
  if (code === 'auth/popup-blocked') return 'permita a janela de login do Google neste navegador e tente novamente';
  if (code === 'auth/network-request-failed') return 'não foi possível conectar · confira sua conexão e tente novamente';
  if (code === 'auth/unauthorized-domain') return 'o login ainda não está disponível neste endereço';
  return 'não foi possível entrar · tente novamente';
}

export const AuthOrb = () => <div className="pulso-auth-orb" data-auth-orb="heartbeat" aria-hidden="true"><div className="pulso-auth-orb-birth"><div className="lotus-orb-membrane pulso-auth-orb-membrane" /></div></div>;

export const LoginScreen = ({ compact = false, onSuccess }: { compact?: boolean; onSuccess?: () => void }) => {
  const reducedMotion = useReducedMotion();
  const [signingIn, setSigningIn] = React.useState(false);
  const [isTauri, setIsTauri] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");

  React.useEffect(() => {
    // Show email/password login form in Tauri OR local development
    setIsTauri(checkIsTauri() || process.env.NODE_ENV === "development");
  }, []);

  const handleLogin = async () => {
    const isTauriDevMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pulso_tauri_dev') === '1';
    if (checkIsTauri() && !isTauriDevMode) {
      setErrorMsg("use seu e-mail e senha para entrar neste aplicativo");
      return;
    }
    setSigningIn(true);
    setErrorMsg("");
    try {
      const signedIn = await authService.signInWithGoogle();
      if (signedIn && !signedIn.isAnonymous) onSuccess?.();
    } catch (error: any) {
      console.error("Login failed:", error);
      setErrorMsg(loginError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setSigningIn(true);
    setErrorMsg("");
    try {
      const signedIn = await authService.signInWithEmail(email, password);
      if (signedIn && !signedIn.isAnonymous) onSuccess?.();
    } catch (error: any) {
      console.error("Email login failed:", error);
      setErrorMsg("não foi possível entrar · confira seu e-mail e senha");
    } finally {
      setSigningIn(false);
    }
  };

  if (compact) {
    return <BrowserAuthState label={signingIn ? 'abrindo sua sessão…' : 'seu espaço de trabalho'} action={signingIn ? 'entrando…' : 'entrar com google'} onAction={handleLogin} disabled={signingIn} error={errorMsg} />;
  }

  return (
    <main className="pulso-auth-entry" data-auth-entry="orb-v2">
      <motion.div className="pulso-auth-content"
        initial={{opacity:0}} animate={{opacity:1}}
        transition={{duration:reducedMotion ? 0 : .45}}>
        <AuthOrb />
        <header className="pulso-auth-heading">
          <h1 className="pulso-auth-wordmark">PULSO</h1>
          <p className="pulso-auth-signature">ÉDEN</p>
        </header>
        <p className="pulso-auth-intro">seu espaço</p>
        <button type="button" onClick={handleLogin} disabled={signingIn} className="pulso-auth-button" aria-busy={signingIn}>
          <span>{signingIn ? 'entrando…' : 'entrar com google'}</span>
          <ArrowRight size={18} strokeWidth={1.25} aria-hidden="true"/>
        </button>
        {isTauri && <form onSubmit={handleEmailLogin} className="pulso-auth-email">
          <label><span>e-mail</span><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} disabled={signingIn} required/></label>
          <label><span>senha</span><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} disabled={signingIn} required/></label>
          <button type="submit" disabled={signingIn} className="pulso-auth-button"><span>{signingIn ? 'entrando…' : 'entrar com e-mail'}</span><ArrowRight size={18} strokeWidth={1.25} aria-hidden="true"/></button>
        </form>}
        {errorMsg && <p role="alert" className="pulso-auth-error">{errorMsg}</p>}
        <p className="pulso-auth-footnote">com sua conta autorizada</p>
      </motion.div>
    </main>
  );
};

const ConfigErrorScreen = () => {
  return (
    <main className="pulso-auth-entry"><div className="pulso-auth-content">
      <h1 className="pulso-auth-wordmark">PULSO</h1>
      <p role="alert" className="pulso-auth-error">não foi possível abrir o acesso</p>
      <button className="pulso-auth-button" onClick={()=>location.reload()}>tentar novamente</button>
    </div></main>
  );
};
