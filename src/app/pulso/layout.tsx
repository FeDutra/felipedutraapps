'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Activity, LogOut, CheckSquare, Sparkles, Mail, MessageCircleMore, Download, ShieldCheck } from 'lucide-react';
import { AuthGate } from '@/apps/pulso/components/auth/AuthGate';
import { authService } from '@/shared/services/authService';
import { User } from 'firebase/auth';

const PULSO_BUILD_REVISION = process.env.NEXT_PUBLIC_PULSO_BUILD_REVISION || 'local';

const PULSO_NAV_GROUPS = [
  {
    label: 'PULSO',
    items: [
      { href: '/pulso/live', label: 'Lótus', icon: Sparkles },
      { href: '/pulso/tarefas', label: 'Tarefas', icon: CheckSquare },
    ],
  },
  {
    label: 'COMUNICAÇÃO',
    items: [
      { href: '/pulso/email', label: 'E-mail', icon: Mail },
      { href: '/pulso/conversas', label: 'Conversas', icon: MessageCircleMore },
      { href: '/pulso/downloads', label: 'Cadastros', icon: Download },
    ],
  },
  {
    label: 'BASTIDOR',
    items: [
      { href: '/pulso/sistema', label: 'Sistema', icon: ShieldCheck },
    ],
  },
];

const PULSO_NAV_ITEMS = PULSO_NAV_GROUPS.flatMap(group => group.items);

export default function PulsoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const cleanPathname = pathname ? (pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname) : '';
  const [user, setUser] = React.useState<User | null>(null);
  const [pulsoTheme, setPulsoTheme] = React.useState('ivory');

  React.useEffect(() => {
    let saved: string | null = 'ivory';
    try {
      saved = window.localStorage.getItem('pulso-theme') || 'ivory';
    } catch (error) {
      console.warn('[PULSO_THEME_STORAGE_UNAVAILABLE]', error);
    }
    if (saved) queueMicrotask(() => setPulsoTheme(saved));
    const handleThemeChange = (e: Event) => {
      const theme = (e as CustomEvent<string>).detail;
      if (theme !== 'black' && theme !== 'orange' && theme !== 'ivory') return;
      setPulsoTheme(theme);
      document.body.classList.toggle('pulso-theme-black', theme === 'black');
      document.body.classList.toggle('pulso-theme-ivory', theme === 'ivory');
      document.documentElement.classList.toggle('pulso-theme-black-preload', theme === 'black');
      document.documentElement.classList.toggle('pulso-theme-ivory-preload', theme === 'ivory');
      let metaTheme = document.querySelector('meta[name="theme-color"]');
      if (!metaTheme) {
        metaTheme = document.createElement('meta');
        metaTheme.setAttribute('name', 'theme-color');
        document.head.appendChild(metaTheme);
      }
      metaTheme.setAttribute('content', theme === 'ivory' ? '#fbf9f5' : theme === 'black' ? '#0f0f0f' : '#b8283e');
    };
    document.body.classList.toggle('pulso-theme-black', saved === 'black');
    document.body.classList.toggle('pulso-theme-ivory', saved === 'ivory');
    document.documentElement.classList.toggle('pulso-theme-black-preload', saved === 'black');
    document.documentElement.classList.toggle('pulso-theme-ivory-preload', saved === 'ivory');
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', saved === 'ivory' ? '#fbf9f5' : saved === 'black' ? '#0f0f0f' : '#b8283e');
    window.addEventListener('pulso-theme-change', handleThemeChange);

    document.documentElement.setAttribute('data-theme', 'dark');
    
    // Listen to user state for the header
    const unsubscribe = authService.onAuthStateChange((u) => {
      setUser(u);
    });
    return () => {
      unsubscribe();
      window.removeEventListener('pulso-theme-change', handleThemeChange);
    };
  }, []);

  const isLivePage = cleanPathname === '/pulso/live';
  const isBrowserMesa = cleanPathname === '/pulso/navegador';
  const isPublicAtelie = cleanPathname === '/pulso/3s';
  const isOrbLab = cleanPathname === '/pulso/orb-lab';

  return (
    <div
      data-pulso-build-revision={PULSO_BUILD_REVISION}
      data-pulso-runtime="web-continuity"
      className={`min-h-screen ${pulsoTheme === 'ivory' ? 'bg-[#fbf9f5]' : pulsoTheme === 'black' ? 'bg-[#0f0f0f]' : 'bg-[#b8283e]'} text-[#fbf9f5] w-full ${pulsoTheme === 'ivory' ? 'selection:bg-[#e6e1d9]' : 'selection:bg-white/20'} flex flex-col xl:flex-row overflow-x-hidden relative`}
    >
      {/* Watermark centralizado de fundo (Lótus) */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 md:w-[600px] md:h-[600px] rounded-full border border-white/5 bg-white/2 pointer-events-none watermark-layout-anim -z-10" />

      {isLivePage || isBrowserMesa || isPublicAtelie || isOrbLab ? (
        <main className="flex-1 min-w-0 w-full max-w-full overflow-x-hidden">
          {isPublicAtelie || isOrbLab ? children : <AuthGate>{children}</AuthGate>}
        </main>
      ) : (
        <>
          {/* MOBILE / TABLET TOP NAV (Hidden on Desktop xl) */}
          <nav className={`xl:hidden relative p-3 md:p-4 flex flex-col items-stretch justify-between gap-3 border-b border-white/10 ${pulsoTheme === 'ivory' ? 'bg-[#fbf9f5]/90' : pulsoTheme === 'black' ? 'bg-[#0f0f0f]/90' : 'bg-[#b8283e]/90'} backdrop-blur-xl sticky top-0 z-50 w-full max-w-full overflow-x-hidden`}>
            {/* Top bar layer: Logo securely on the left, Profile & Logout securely on the right */}
            <div className="flex items-center justify-between gap-4 w-full">
              {/* Logo & v0.1 */}
              <div className="flex items-center gap-2 shrink-0 min-w-0">
                <Link href="/" prefetch={false} className="p-1.5 hover:bg-white/5 rounded-xl transition-colors shrink-0">
                  <ArrowLeft size={16} className="text-[#fbf9f5]/55 hover:text-white" />
                </Link>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 flex items-center justify-center text-white shrink-0">
                    <Activity size={14} />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xs font-black tracking-tight leading-none truncate">PULSO</h1>
                    <p className="text-[8px] text-[#fbf9f5]/55 font-medium mt-0.5 truncate">Central Viva</p>
                  </div>
                </div>
                <span className="text-[8px] font-mono tracking-widest text-[#fbf9f5]/40 uppercase shrink-0 ml-1">
                  v0.1
                </span>
              </div>

              {/* User info & Logout Button */}
              <div className="flex items-center gap-2 shrink-0">
                {user && (
                  <div className="flex items-center gap-2">
                    <div className="hidden sm:block text-right min-w-0 max-w-[160px]">
                      <p className="text-[9px] font-black text-[#fbf9f5]/85 leading-none mb-0.5 truncate">{user.displayName}</p>
                      <p className="text-[7px] font-medium text-[#fbf9f5]/45 leading-none truncate">{user.email}</p>
                    </div>
                    <button 
                      onClick={() => authService.logout()}
                      className="p-2 bg-transparent text-[#fbf9f5]/55 hover:text-white transition-all group shrink-0 border-none cursor-pointer outline-none"
                      title="Sair"
                    >
                      <LogOut size={12} className="group-hover:scale-110 transition-transform" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Center Section: Navigation pill container */}
            <div className="flex items-center justify-start sm:justify-center gap-2 border-b border-white/5 w-full max-w-full overflow-x-auto custom-scrollbar flex-nowrap shrink-0">
              {PULSO_NAV_ITEMS.map((item) => {
                const isActive = cleanPathname === item.href || cleanPathname.startsWith(item.href + '/');
                return (
                  <Link 
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className={`flex items-center gap-1.5 px-2 py-2 text-[9px] font-mono uppercase tracking-widest transition-all shrink-0 whitespace-nowrap ${
                      isActive 
                        ? 'text-white font-bold' 
                        : 'text-[#fbf9f5]/55 hover:text-white'
                    }`}
                  >
                    <item.icon size={12} />
                    <span className="block">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* DESKTOP SIDEBAR (Hidden on Mobile/Tablet, visible on Desktop xl) */}
          <aside className={`hidden xl:flex flex-col justify-between w-64 min-w-[16rem] h-screen static xl:sticky top-0 border-r border-white/10 ${pulsoTheme === 'ivory' ? 'bg-[#fbf9f5]/95' : pulsoTheme === 'black' ? 'bg-[#0f0f0f]/95' : 'bg-[#b8283e]/95'} backdrop-blur-2xl z-50 p-4 shrink-0`}>
            {/* Top Section: Logo & Nav items */}
            <div className="flex flex-col gap-6">
              {/* Logo & Back button */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Link href="/" prefetch={false} className="p-1.5 hover:bg-white/5 rounded-xl transition-colors shrink-0 -ml-1.5" title="Voltar para Home">
                    <ArrowLeft size={16} className="text-[#fbf9f5]/55 hover:text-white" />
                  </Link>
                  <div className="w-8 h-8 flex items-center justify-center text-white shrink-0">
                    <Activity size={16} />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm font-light tracking-wide leading-none truncate">PULSO</h1>
                    <p className="text-[9px] text-[#fbf9f5]/55 font-medium mt-0.5 truncate">Central Viva</p>
                  </div>
                </div>
                <span className="text-[8px] font-mono tracking-widest text-[#fbf9f5]/40 uppercase shrink-0">
                  v0.1
                </span>
              </div>

              {/* A arquitetura fica explícita: trabalho e comunicação na frente; sistema atrás. */}
              <div className="flex flex-col gap-6 mt-2">
                {PULSO_NAV_GROUPS.map(group => (
                  <div key={group.label} className="flex flex-col gap-1">
                    <p className="text-[8px] font-mono tracking-[0.2em] uppercase text-[#fbf9f5]/25 px-3.5 mb-1.5">{group.label}</p>
                    {group.items.map((item) => {
                      const isActive = cleanPathname === item.href || cleanPathname.startsWith(item.href + '/');
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={false}
                          className={`flex items-center gap-3 px-3.5 py-2.5 text-xs tracking-wide rounded-2xl transition-all border ${
                            isActive
                              ? 'text-white font-medium font-mono bg-white/[0.07] border-white/10'
                              : 'text-[#fbf9f5]/52 hover:text-white border-transparent hover:bg-white/[0.03]'
                          }`}
                        >
                          <item.icon size={14} className={isActive ? 'text-white' : 'text-[#fbf9f5]/35'} strokeWidth={isActive ? 2 : 1.5} />
                          <span className="block truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Section: Profile & Logout */}
            {user ? (
              <div className="flex items-center justify-between gap-3 p-2.5 mt-4 border-t border-white/5 pt-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 flex items-center justify-center font-mono text-xs text-white/50 shrink-0">
                    [{user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}]
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-light text-white leading-tight truncate">{user.displayName || 'Usuário'}</p>
                    <p className="text-[9px] font-mono text-[#fbf9f5]/45 leading-tight truncate">{user.email}</p>
                  </div>
                </div>
                <button 
                  onClick={() => authService.logout()}
                  className="p-2 bg-transparent border-none text-[#fbf9f5]/55 hover:text-white transition-all group shrink-0 cursor-pointer outline-none"
                  title="Sair"
                >
                  <LogOut size={14} className="group-hover:scale-110 transition-transform" />
                </button>
              </div>
            ) : (
              <div className="h-12" />
            )}
          </aside>

          {/* MAIN CONTENT AREA */}
          <main className="flex-1 min-w-0 w-full max-w-full overflow-x-hidden">
            <AuthGate>
              {children}
            </AuthGate>
          </main>
        </>
      )}
    </div>
  );
}
