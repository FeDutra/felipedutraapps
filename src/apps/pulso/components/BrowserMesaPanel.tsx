'use client';

import React from 'react';
import {
  ChevronRight,
  CircleDot,
  Folder,
  FolderPlus,
  Globe2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  ShieldCheck,
  PanelLeft,
  RotateCw,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import './BrowserMesaPanel.css';

type SpaceId = 'pulso' | 'trabalho' | 'referencias';
type RemotePage = { id: string; title: string; url: string };
type SavedItem = { id: string; title: string; url: string };
type Collection = { id: string; label: string; items: SavedItem[] };
type HistoryItem = SavedItem & { visitedAt: number };

const STATE_KEY = 'pulso-browser-arc-state-v1';
const HISTORY_KEY = 'pulso-browser-history-v1';
const BROWSER_RELEASE_MARK = 'web-ux-v1';

const SPACES: Array<{ id: SpaceId; label: string }> = [
  { id: 'pulso', label: 'PULSO' },
  { id: 'trabalho', label: 'trabalho' },
  { id: 'referencias', label: 'referências' },
];

const INITIAL_COLLECTIONS: Record<SpaceId, Collection[]> = {
  pulso: [{ id: 'fixadas', label: 'fixadas', items: [{ id: 'pulso-notion', title: 'PULSO · Notion', url: 'https://www.notion.so' }] }],
  trabalho: [{ id: 'projetos', label: 'projetos', items: [] }, { id: 'clientes', label: 'clientes', items: [] }],
  referencias: [{ id: 'arquivo', label: 'arquivo', items: [] }],
};

// Uma sessão real, externa e isolada. A PULSO desenha a cartografia e comanda
// a sessão pela ponte privada /api; ela nunca lê ou armazena cookies.
// The browser runtime is intentionally private to Fe's Tailnet. CI may
// override this endpoint, but the desktop build must retain the proven
// canonical bridge instead of silently shipping a non-functional panel.
const BROWSER_REMOTE_URL = (
  process.env.NEXT_PUBLIC_PULSO_BROWSER_URL
  || 'https://srv1499601.tailb70e29.ts.net:8443'
).replace(/\/$/, '');
const BROWSER_API_URL = BROWSER_REMOTE_URL ? `${BROWSER_REMOTE_URL}/api` : '';

const pageLabel = (page: RemotePage) => {
  if (page.title && page.title !== 'about:blank') return page.title;
  try { return new URL(page.url).hostname || 'nova página'; } catch { return 'nova página'; }
};

const navigableUrl = (value: string) => {
  const raw = value.trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w-]+(?:\.[\w-]+)+(?:[/?#].*)?$/i.test(raw)) return `https://${raw}`;
  return `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
};

const asSavedItem = (page: RemotePage): SavedItem => ({
  id: `saved-${page.id}-${Date.now()}`,
  title: pageLabel(page),
  url: page.url,
});

const restoreCollections = (value: unknown): Record<SpaceId, Collection[]> => {
  if (!value || typeof value !== 'object') return INITIAL_COLLECTIONS;
  const candidate = value as Partial<Record<SpaceId, Collection[]>>;
  return SPACES.reduce((state, space) => {
    const entries = Array.isArray(candidate[space.id]) ? candidate[space.id]! : INITIAL_COLLECTIONS[space.id];
    state[space.id] = entries.map((collection) => ({
      ...collection,
      items: Array.isArray(collection.items)
        ? collection.items.map((item) => typeof item === 'string' ? { id: `legacy-${item}`, title: item, url: '' } : item)
        : [],
    }));
    return state;
  }, {} as Record<SpaceId, Collection[]>);
};

interface BrowserMesaPanelProps {
  isOpen: boolean;
  isVisible?: boolean;
  onClose: () => void;
  onToggleCollapse?: () => void;
  onExpandChange?: (expanded: boolean) => void;
  requestedUrl?: string | null;
  onRequestedUrlConsumed?: () => void;
}

export function BrowserMesaPanel({ isOpen, isVisible = true, onClose, onToggleCollapse, onExpandChange, requestedUrl, onRequestedUrlConsumed }: BrowserMesaPanelProps) {
  const reducedMotion = useReducedMotion();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [frameRevision, setFrameRevision] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const pendingRefresh = React.useRef<Promise<void> | null>(null);
  const stateAbort = React.useRef<AbortController | null>(null);
  const activeVisit = React.useRef('');
  const [activeSpace, setActiveSpace] = React.useState<SpaceId>('pulso');
  const [collections, setCollections] = React.useState(INITIAL_COLLECTIONS);
  const [expanded, setExpanded] = React.useState(false);
  const [frameLoaded, setFrameLoaded] = React.useState(false);
  const [pages, setPages] = React.useState<RemotePage[]>([]);
  const [activeTargetId, setActiveTargetId] = React.useState<string | null>(null);
  const [omnibox, setOmnibox] = React.useState('');
  const [isCreatingFolder, setIsCreatingFolder] = React.useState(false);
  const [folderName, setFolderName] = React.useState('');
  const [bridgeError, setBridgeError] = React.useState<string | null>(null);
  const omniboxRef = React.useRef<HTMLInputElement>(null);
  const [suggestionIndex, setSuggestionIndex] = React.useState(0);
  const [history, setHistory] = React.useState<HistoryItem[]>([]);
  const [draggedItem, setDraggedItem] = React.useState<SavedItem | null>(null);
  const [dropCollectionId, setDropCollectionId] = React.useState<string | null>(null);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const hydrate = window.setTimeout(() => {
      try {
        const savedCollections = localStorage.getItem(STATE_KEY);
        const savedHistory = localStorage.getItem(HISTORY_KEY);
        if (savedCollections) setCollections(restoreCollections(JSON.parse(savedCollections)));
        if (savedHistory) { const parsed = JSON.parse(savedHistory); if (Array.isArray(parsed)) setHistory(parsed.filter((item) => item && typeof item.url === 'string').slice(0, 60)); }
      } catch {
        // Persistência local é uma conveniência; a sessão nunca depende dela.
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(hydrate);
  }, []);

  React.useEffect(() => {
    if (hydrated) { try { localStorage.setItem(STATE_KEY, JSON.stringify(collections)); } catch { /* Storage may be unavailable; keep the workspace usable. */ } }
  }, [collections, hydrated]);

  React.useEffect(() => {
    if (hydrated) { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 60))); } catch { /* Keep in-memory history. */ } }
  }, [history, hydrated]);

  const rememberPage = React.useCallback((page: RemotePage) => {
    if (!page.url || page.url === 'about:blank') return;
    const next = { id: page.id, title: pageLabel(page), url: page.url, visitedAt: Date.now() };
    setHistory((current) => [next, ...current.filter((entry) => entry.url !== next.url)].slice(0, 60));
  }, []);

  const request = React.useCallback(async (path: string, options?: RequestInit) => {
    if (!BROWSER_API_URL) throw new Error('sessão não configurada');
    const signal = options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(8000)])
      : AbortSignal.timeout(8000);
    const response = await fetch(`${BROWSER_API_URL}${path}`, {
      ...options, signal,
      headers: { ...(options?.body ? { 'content-type': 'application/json' } : {}), ...(options?.headers || {}) },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'sessão indisponível');
    return body;
  }, []);

  // One request at a time, including manual refresh after commands.
  const refreshPages = React.useCallback((): Promise<void> => {
    if (pendingRefresh.current) return pendingRefresh.current;
    const controller = new AbortController();
    stateAbort.current = controller;
    const pending = (async () => {
      try {
        const state = await request('/v1/state', { signal: controller.signal });
        if (controller.signal.aborted) return;
        const nextPages: RemotePage[] = Array.isArray(state.pages) ? state.pages : [];
        setPages((current) => JSON.stringify(current) === JSON.stringify(nextPages) ? current : nextPages);
        setActiveTargetId(state.activeTargetId || null);
        const active = nextPages.find((page) => page.id === state.activeTargetId);
        const visit = active ? `${active.id}|${active.url}` : '';
        if (active && visit !== activeVisit.current) rememberPage(active);
        activeVisit.current = visit;
        setBridgeError(null);
      } catch {
        if (!controller.signal.aborted) setBridgeError('não foi possível conectar à sessão. verifique a conexão ou tente novamente.');
      } finally {
        pendingRefresh.current = null;
      }
    })();
    pendingRefresh.current = pending;
    return pending;
  }, [rememberPage, request]);

  React.useEffect(() => {
    if (!isOpen || !isVisible || !hydrated || !BROWSER_API_URL) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!document.hidden) await refreshPages();
      if (!disposed) timer = setTimeout(tick, 4000);
    };
    timer = setTimeout(tick, 0);
    return () => { disposed = true; clearTimeout(timer); stateAbort.current?.abort(); };
  }, [isOpen, isVisible, hydrated, refreshPages]);

  const navigate = React.useCallback(async (rawUrl: string) => {
    const url = navigableUrl(rawUrl);
    setBusy(true);
    try {
    await request('/v1/navigate', { method: 'POST', body: JSON.stringify({ url, targetId: activeTargetId }) });
    setOmnibox('');
    await pendingRefresh.current;
    await refreshPages();
    } finally { setBusy(false); }
  }, [activeTargetId, refreshPages, request]);

  React.useEffect(() => {
    if (!requestedUrl || !isOpen) return;
    const navigation = window.setTimeout(() => {
      void navigate(requestedUrl).catch((error) => setBridgeError(error instanceof Error ? error.message : 'não foi possível abrir'));
      onRequestedUrlConsumed?.();
    }, 0);
    return () => window.clearTimeout(navigation);
  }, [isOpen, navigate, onRequestedUrlConsumed, requestedUrl]);

  const suggestions = React.useMemo(() => {
    const value = omnibox.trim();
    if (!value) return [];
    const query = encodeURIComponent(value);
    const seen = new Set<string>();
    const remembered = [...pages, ...history]
      .filter((page) => `${pageLabel(page)} ${page.url}`.toLowerCase().includes(value.toLowerCase()))
      .filter((page) => (seen.has(page.url) ? false : (seen.add(page.url), true)))
      .slice(0, 5)
      .map((page) => ({ label: pageLabel(page), value: page.url, hint: history.some((entry) => entry.url === page.url) ? 'histórico' : 'em curso' }));
    const candidates = [
      { label: `abrir ${value}`, value, hint: 'endereço' },
      { label: `buscar “${value}”`, value: `https://www.google.com/search?q=${query}`, hint: 'web' },
      ...remembered,
    ];
    return candidates;
  }, [history, omnibox, pages]);

  if (!isOpen) return null;

  const openAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    const address = omnibox.trim();
    if (!address) return omniboxRef.current?.focus();
    try {
      await navigate(suggestions[suggestionIndex]?.value || address);
    } catch (error) { setBridgeError(error instanceof Error ? error.message : 'não foi possível abrir'); }
  };

  const focusSearch = () => requestAnimationFrame(() => omniboxRef.current?.focus({ preventScroll: true }));

  const createPage = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setOmnibox('');
    // O foco é imediato e não pode depender da saúde da ponte remota.
    focusSearch();
    try {
      await request('/v1/pages', { method: 'POST', body: JSON.stringify({}) });
      await pendingRefresh.current;
      await refreshPages();
      focusSearch();
    } catch (error) { setBridgeError(error instanceof Error ? error.message : 'não foi possível criar página'); }
  };

  const activatePage = async (targetId: string) => {
    try {
      await request(`/v1/pages/${targetId}/activate`, { method: 'POST', body: '{}' });
      await pendingRefresh.current;
      await refreshPages();
    } catch (error) { setBridgeError(error instanceof Error ? error.message : 'não foi possível abrir página'); }
  };

  const closePage = async (event: React.MouseEvent, targetId: string) => {
    event.stopPropagation();
    try {
      await request(`/v1/pages/${targetId}`, { method: 'DELETE' });
      await pendingRefresh.current;
      await refreshPages();
    } catch (error) { setBridgeError(error instanceof Error ? error.message : 'não foi possível fechar página'); }
  };

  const createFolder = (event: React.FormEvent) => {
    event.preventDefault();
    const label = folderName.trim();
    if (!label) return;
    setCollections((current) => ({
      ...current,
      [activeSpace]: [...current[activeSpace], { id: `${activeSpace}-${Date.now()}`, label, items: [] }],
    }));
    setFolderName('');
    setIsCreatingFolder(false);
  };

  const placeInCollection = (collectionId: string) => {
    if (!draggedItem) return;
    setCollections((current) => ({
      ...current,
      [activeSpace]: current[activeSpace].map((collection) => ({
        ...collection,
        items: collection.id === collectionId
          ? [draggedItem, ...collection.items.filter((item) => item.url !== draggedItem.url)]
          : collection.items.filter((item) => item.id !== draggedItem.id),
      })),
    }));
    setDraggedItem(null);
    setDropCollectionId(null);
  };

  const toggleExpanded = () => {
    const next = !expanded;
    setExpanded(next);
    onExpandChange?.(next);
  };

  const safeNavigate = (value: string) => void navigate(value).catch(() => setBridgeError('não foi possível abrir a página. tente novamente.'));
  const activePage = pages.find((page) => page.id === activeTargetId);
  const reconnect = () => { setFrameLoaded(false); setFrameRevision((value) => value + 1); void refreshPages(); };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.28 }}
        data-browser-release={BROWSER_RELEASE_MARK} data-sidebar-open={sidebarOpen}
        className="pulso-web pulso-surface-glass pulso-glass-screen"
      >
        <header className="web-toolbar">
          <button type="button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="alternar biblioteca web" aria-expanded={sidebarOpen}><PanelLeft size={15} strokeWidth={1.25}/></button>
          <span className="web-identity"><span aria-hidden="true">○</span> web</span>
          <span className="web-current" title={activePage?.url}>{activePage ? pageLabel(activePage) : 'sua pesquisa'}</span>
          <button type="button" onClick={reconnect} aria-label="reconectar sessão web" title="reconectar sessão"><RotateCw size={14} strokeWidth={1.25}/></button>
          <button type="button" onClick={toggleExpanded} aria-label={expanded ? 'reduzir web' : 'expandir web'} title={expanded ? 'reduzir' : 'expandir'}>{expanded ? <Minimize2 size={14}/> : <Maximize2 size={14}/>}</button>
          {onToggleCollapse && <button type="button" onClick={onToggleCollapse} aria-label="recolher web"><ChevronRight size={15}/></button>}
          <button type="button" onClick={onClose} aria-label="fechar web"><X size={15}/></button>
        </header>
        <aside className="web-library" aria-label="biblioteca web">
          <form onSubmit={openAddress} className="web-search">
            <label><Search size={13} strokeWidth={1.25}/><input ref={omniboxRef} value={omnibox} onChange={(event) => { setOmnibox(event.target.value); setSuggestionIndex(0); }} onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && suggestions.length) { event.preventDefault(); setSuggestionIndex((current) => (current + 1) % suggestions.length); }
              if (event.key === 'ArrowUp' && suggestions.length) { event.preventDefault(); setSuggestionIndex((current) => (current - 1 + suggestions.length) % suggestions.length); }
              if (event.key === 'Escape') setOmnibox('');
            }} placeholder="pesquisar ou abrir" aria-label="pesquisar ou abrir endereço"/></label>
            {suggestions.length > 0 && <div className="web-suggestions pulso-surface-glass pulso-glass-screen">{suggestions.map((suggestion, index) => <button type="button" key={`${suggestion.value}-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => safeNavigate(suggestion.value)} data-selected={index === suggestionIndex}><span>{suggestion.label}</span><small>{suggestion.hint}</small></button>)}</div>}
          </form>
          <div className="web-spaces"><p className="web-label">espaços salvos</p>{SPACES.map((space) => <button type="button" key={space.id} onClick={() => setActiveSpace(space.id)} aria-pressed={activeSpace === space.id} className="web-row"><CircleDot size={10}/><span>{space.label}</span></button>)}</div>
          <div className="web-scroll">
            <div className="web-section-title"><p className="web-label">coleções</p><button type="button" onClick={() => setIsCreatingFolder(true)} aria-label="criar coleção"><FolderPlus size={14}/></button></div>
            {isCreatingFolder && <form onSubmit={createFolder} className="web-folder-form"><input autoFocus value={folderName} onChange={(event) => setFolderName(event.target.value)} onBlur={() => !folderName.trim() && setIsCreatingFolder(false)} placeholder="nome da coleção" aria-label="nome da coleção"/><button type="submit" aria-label="salvar coleção"><Plus size={13}/></button></form>}
            {collections[activeSpace].map((collection) => <div key={collection.id} onDragOver={(event) => { event.preventDefault(); setDropCollectionId(collection.id); }} onDragLeave={() => setDropCollectionId(null)} onDrop={(event) => { event.preventDefault(); placeInCollection(collection.id); }} className="web-collection" data-drop={dropCollectionId === collection.id}>
              <div className="web-collection-title"><Folder size={12}/><span>{collection.label}</span><small>{collection.items.length || ''}</small></div>
              {collection.items.map((item) => <button type="button" draggable key={item.id} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; setDraggedItem(item); }} onDragEnd={() => { setDraggedItem(null); setDropCollectionId(null); }} onClick={() => item.url && safeNavigate(item.url)} className="web-row web-saved"><span className="web-dot"/><span>{item.title}</span></button>)}
            </div>)}
            <div className="web-section-title"><p className="web-label">em curso</p><button type="button" onClick={createPage} aria-label="nova página"><Plus size={14}/></button></div>
            {pages.map((page) => <div draggable key={page.id} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; setDraggedItem(asSavedItem(page)); }} onDragEnd={() => { setDraggedItem(null); setDropCollectionId(null); }} className="web-tab" data-active={page.id === activeTargetId}>
              <button type="button" onClick={() => void activatePage(page.id)} title={`${page.url} · arraste para uma coleção`}><Globe2 size={12}/><span>{pageLabel(page)}</span></button>
              <button type="button" onClick={(event) => void closePage(event, page.id)} aria-label={`fechar ${pageLabel(page)}`}><X size={12}/></button>
            </div>)}
          </div>
          <footer className="web-library-footer"><span><ShieldCheck size={12}/>perfil isolado</span><small>coleções neste dispositivo</small></footer>
        </aside>
        <section className="web-page" aria-label="página web" aria-busy={busy}>
          {busy && <div className="web-navigation-status" role="status">abrindo página…</div>}
          {bridgeError && <div className="web-connection-error pulso-surface-glass pulso-glass-screen" role="status"><p>{bridgeError}</p><button type="button" onClick={reconnect}>tentar novamente</button></div>}
          {BROWSER_REMOTE_URL ? <>
            {!frameLoaded && !bridgeError && <div className="web-loading"><span>○</span><p>conectando à sessão</p></div>}
            <iframe key={frameRevision} title="WEB PULSO" src={BROWSER_REMOTE_URL} onLoad={() => setFrameLoaded(true)} allow="clipboard-read; clipboard-write; fullscreen"/>
          </> : <div className="web-loading"><Globe2 size={20}/><p>sessão ainda não conectada</p></div>}
        </section>
      </motion.div>
    </AnimatePresence>
  );
}
