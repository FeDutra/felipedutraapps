'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Plus, X } from 'lucide-react';
import { AMBIENTES, AMBIENTE_LABELS, type AmbienteId, type AmbienteView } from '../lib/ambientes';
import { benchesForAmbiente, DOCK_BENCHES, type DockBenchId } from '../lib/ambienteDocks';
import { AGENT_IDENTITIES } from '../lib/assistantIdentity';
import { AgentGlyph } from './AgentGlyph';
import { AmbienteGlyph } from './AmbientePicker';
import {
  companionPairForBench,
  canOpenCompanion,
  MODULAR_KEYBOARD_LARGE_STEP_PX,
  MODULAR_KEYBOARD_STEP_PX,
  type CompanionPilotBenchId,
  type ModularColumnGeometry,
  type ModularFocusPanel,
  type ModularPreset,
} from '../lib/modularWorkspaceLayout';

interface AmbienteSpacesBarProps {
  currentAmbiente: AmbienteView;
  allowedAmbientes: readonly AmbienteId[];
  onSelect: (ambiente: AmbienteId) => void;
}

/**
 * Mac-Spaces style persistent environment bar for the desktop header.
 * Exposes strictly the environments authorized by clientProfile.ambienteIds.
 */
export function AmbienteSpacesBar({
  currentAmbiente,
  allowedAmbientes,
  onSelect,
}: AmbienteSpacesBarProps) {
  const visibleAmbientes = React.useMemo(
    () => AMBIENTES.filter(id => allowedAmbientes.includes(id)),
    [allowedAmbientes],
  );

  if (!visibleAmbientes.length) return null;

  return (
    <nav
      aria-label="Ambientes"
      data-modular-spaces-bar="true"
      className="pulso-modular-spaces hidden md:flex items-center"
    >
      {visibleAmbientes.map(id => {
        const active = currentAmbiente === id;
        return (
          <button
            key={id}
            type="button"
            data-modular-ambiente={id}
            data-ambiente-space={id}
            aria-current={active ? 'page' : undefined}
            aria-label={AMBIENTE_LABELS[id]}
            title={AMBIENTE_LABELS[id]}
            onClick={event => {
              event.stopPropagation();
              onSelect(id);
            }}
            className="pulso-space-tab"
            data-active={active ? 'true' : 'false'}
          >
            <span className="pulso-space-glyph" aria-hidden="true">
              <AmbienteGlyph id={id} size={13} />
            </span>
            <span className="pulso-space-label">{AMBIENTE_LABELS[id]}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface AgentVerticalRailProps {
  ambiente: AmbienteView;
  activeBench: DockBenchId | null;
  benchCollapsed: boolean;
  companionBenchId: CompanionPilotBenchId | null;
  ready: boolean;
  disabledByFocus?: boolean;
  onSelectBench: (id: DockBenchId) => void;
  onAddCompanion: (id: CompanionPilotBenchId) => void;
}

/**
 * Permanent ultrathin right-side vertical agent rail on desktop.
 * Positioned below DevicePresenceRail so real machine indicators remain
 * untouched and unobstructed in their canonical top-right location.
 */
export function AgentVerticalRail({
  ambiente,
  activeBench,
  benchCollapsed,
  companionBenchId,
  ready,
  disabledByFocus = false,
  onSelectBench,
  onAddCompanion,
}: AgentVerticalRailProps) {
  const benches = React.useMemo(() => benchesForAmbiente(ambiente), [ambiente]);
  const eligibleCompanion = companionPairForBench(ambiente, activeBench);

  return (
    <aside
      aria-label={`Agentes · ${AMBIENTE_LABELS[ambiente]}`}
      aria-hidden={disabledByFocus || undefined}
      inert={disabledByFocus || undefined}
      data-modular-agent-rail="true"
      data-ambiente-rail={ambiente}
      className="pulso-agent-rail hidden md:flex"
    >
      <nav aria-label={`bancadas de ${AMBIENTE_LABELS[ambiente]}`} className="pulso-agent-rail-list">
        {benches.map(id => {
          const spec = DOCK_BENCHES[id];
          const identity = AGENT_IDENTITIES[spec.agent];
          const isPrimary = activeBench === id;
          const isPrimaryVisible = isPrimary && !benchCollapsed;
          const isPrimaryHidden = isPrimary && benchCollapsed;
          const isCompanion = companionBenchId === id;
          const canAddAsCompanion = canOpenCompanion(ambiente, activeBench, id) && !isCompanion;
          const statusNote = spec.status === 'planned' ? ' · em preparação' : '';
          const actionLabel = isPrimaryVisible
            ? `ocultar ${identity.name} mantendo edição`
            : isPrimaryHidden
              ? `restaurar ${identity.name}`
              : isCompanion
                ? `fechar ${identity.name} ao lado`
                : `abrir ${identity.name}`;

          return (
            <div key={id} className="pulso-agent-rail-slot">
              <button
                type="button"
                disabled={!ready}
                data-modular-agent={id}
                data-rail-bench={id}
                data-bench-status={spec.status}
                data-active={isPrimaryVisible || isCompanion ? 'true' : 'false'}
                data-collapsed={isPrimaryHidden ? 'true' : 'false'}
                data-companion={isCompanion ? 'true' : 'false'}
                aria-pressed={isPrimaryVisible || isCompanion}
                aria-label={actionLabel}
                title={
                  canAddAsCompanion
                    ? `${identity.name} · ${identity.description || ''} · clique abre principal; + ou clique direito abre ao lado`
                    : `${identity.name} · ${identity.description || ''}${statusNote}`
                }
                onClick={event => {
                  event.stopPropagation();
                  onSelectBench(id);
                }}
                onContextMenu={event => {
                  if (!ready) return;
                  if (!activeBench) {event.preventDefault();event.stopPropagation();onSelectBench(id);return;}
                  if (!canAddAsCompanion) return;
                  event.preventDefault();
                  event.stopPropagation();
                  onAddCompanion(id as CompanionPilotBenchId);
                }}
                className="pulso-agent-rail-item"
              >
                <span className="pulso-agent-rail-glyph" aria-hidden="true">
                  <AgentGlyph glyph={identity.glyph} />
                </span>
                <span className="pulso-agent-rail-name">{identity.name}</span>
              </button>

              {canAddAsCompanion && (
                <button
                  type="button"
                  disabled={!ready}
                  data-modular-add-companion={id}
                  aria-label={`adicionar ${identity.name} ao lado`}
                  title={`Adicionar ${identity.name} ao lado (${AMBIENTE_LABELS[ambiente]})`}
                  onClick={event => {
                    event.stopPropagation();
                    onAddCompanion(id as CompanionPilotBenchId);
                  }}
                  className="pulso-agent-rail-add"
                >
                  <Plus size={10} strokeWidth={1.5} />
                </button>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

interface ModularColumnResizerProps {
  boundary: 'chat' | 'mesa';
  x: number;
  valueNow: number;
  label: string;
  onResize: (boundary: 'chat' | 'mesa', clientX: number) => void;
  onNudge: (boundary: 'chat' | 'mesa', deltaPx: number) => void;
  onReset: (boundary: 'chat' | 'mesa') => void;
  onDraggingChange: (dragging: boolean) => void;
}

export function ModularColumnResizer({
  boundary,
  x,
  valueNow,
  label,
  onResize,
  onNudge,
  onReset,
  onDraggingChange,
}: ModularColumnResizerProps) {
  const [dragging, setDragging] = React.useState(false);
  const pointerIdRef = React.useRef<number | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    pointerIdRef.current = event.pointerId;
    setDragging(true);
    onDraggingChange(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    event.preventDefault();
    onResize(boundary, event.clientX);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    setDragging(false);
    onDraggingChange(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? MODULAR_KEYBOARD_LARGE_STEP_PX : MODULAR_KEYBOARD_STEP_PX;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onNudge(boundary, -step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onNudge(boundary, step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      onNudge(boundary, -2000);
    } else if (event.key === 'End') {
      event.preventDefault();
      onNudge(boundary, 2000);
    } else if (event.key === 'Enter' || event.key === '0') {
      event.preventDefault();
      onReset(boundary);
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={15}
      aria-valuemax={85}
      aria-valuenow={Math.max(15, Math.min(85, Math.round(valueNow)))}
      data-modular-resizer={boundary}
      data-dragging={dragging ? 'true' : 'false'}
      title={`${label} · arraste ou use setas; duplo clique iguala`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onDoubleClick={event => {
        event.stopPropagation();
        onReset(boundary);
      }}
      onKeyDown={handleKeyDown}
      className="pulso-modular-resizer hidden md:flex"
      style={{ left: `${Math.round(x - 5)}px` }}
    >
      <span aria-hidden="true" className="pulso-modular-resizer-thread" />
    </div>
  );
}

interface ModularWorkspaceChromeProps {
  geometry: ModularColumnGeometry;
  focusedPanel: ModularFocusPanel | null;
  eligibleCompanion: CompanionPilotBenchId | null;
  onFocusPanel: (panel: ModularFocusPanel | null) => void;
  onAddCompanion: (id: CompanionPilotBenchId) => void;
  onCloseChat: () => void;
  hasSplitChats?: boolean;
  onCloseBench: () => void;
  onCloseCompanion: () => void;
  onToggleChatCollapse: () => void;
  onApplyPreset: (preset: ModularPreset) => void;
  onResize: (boundary: 'chat' | 'mesa', clientX: number) => void;
  onNudge: (boundary: 'chat' | 'mesa', deltaPx: number) => void;
  onDraggingChange: (dragging: boolean) => void;
}

const FOCUS_PANEL_LABELS: Record<ModularFocusPanel, string> = {
  chat: 'conversa',
  bench: 'bancada',
  companion: 'segunda bancada',
  mesa: 'MESA',
};

/**
 * Renders thin draggable separators, per-panel discreet focus triggers,
 * focus scrim/exit control, collapsible/restorable chat edge controls,
 * visible companion bench trigger (Studio EIXO+VERBO), and equal-split presets.
 */
export function ModularWorkspaceChrome({
  geometry,
  focusedPanel,
  eligibleCompanion,
  onFocusPanel,
  onAddCompanion,
  onCloseChat,
  hasSplitChats = false,
  onCloseBench,
  onCloseCompanion,
  onToggleChatCollapse,
  onApplyPreset,
  onResize,
  onNudge,
  onDraggingChange,
}: ModularWorkspaceChromeProps) {
  const exitFocusButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!focusedPanel) return;
    const previous = document.activeElement as HTMLElement | null;
    exitFocusButtonRef.current?.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const panelSelector = focusedPanel === 'mesa'
        ? '[data-modular-panel="mesa"], .pulso-mesa-shell'
        : focusedPanel === 'chat'
          ? '[data-modular-panel="chat"], .pulso-composer-shell'
          : `[data-modular-panel="${focusedPanel}"]`;
      const roots = [...document.querySelectorAll<HTMLElement>(panelSelector),
        ...document.querySelectorAll<HTMLElement>('[data-modular-focus-bar], [role="dialog"][aria-modal="true"]')];
      const controls = [...new Set(roots.flatMap(root => [...root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
      )]))].filter(node => !node.closest('[inert]') && node.getClientRects().length > 0);
      if (!controls.length) return;
      const index = controls.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      const nextIndex = index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[nextIndex].focus({ preventScroll: true });
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [focusedPanel]);

  const isTwoPane =
    geometry.mode === 'chat-bench' ||
    geometry.mode === 'chat-mesa' ||
    geometry.mode === 'bench-mesa';
  const isThreePane = geometry.mode === 'three-col';

  const handleResetBoundary = (boundary: 'chat' | 'mesa') => {
    if (isThreePane) {
      onApplyPreset('thirds');
      return;
    }
    if (boundary === 'chat' || boundary === 'mesa') {
      onApplyPreset('halves');
    }
  };

  const companionIdentity = eligibleCompanion
    ? AGENT_IDENTITIES[DOCK_BENCHES[eligibleCompanion].agent]
    : null;

  return (
    <>
      {/* Deliberate local lens/blur scrim when user explicitly focuses one mounted panel */}
      {focusedPanel && (
        <>
          <div
            data-modular-focus-backdrop="true"
            role="presentation"
            aria-hidden="true"
            onClick={event => {
              event.stopPropagation();
              onFocusPanel(null);
            }}
            className="pulso-modular-focus-backdrop hidden md:block"
          />
          <div
            data-modular-focus-bar="true"
            role="region"
            aria-label={`Foco em ${FOCUS_PANEL_LABELS[focusedPanel]}`}
            className="pulso-modular-focus-bar hidden md:flex"
          >
            <span className="pulso-modular-focus-caption">
              foco · {FOCUS_PANEL_LABELS[focusedPanel]}
            </span>
            {focusedPanel!=='mesa'&&!(focusedPanel==='chat'&&hasSplitChats)&&<button type="button" data-modular-close-panel={focusedPanel} aria-label={focusedPanel === 'chat' ? 'fechar conversa' : focusedPanel === 'companion' ? 'fechar segunda bancada' : 'fechar bancada'}
              onClick={() => { if(focusedPanel==='chat')onCloseChat();else if(focusedPanel==='bench')onCloseBench();else if(focusedPanel==='companion')onCloseCompanion(); }} className="pulso-modular-whisper-btn" ><X size={14}/></button>}
            <button
              ref={exitFocusButtonRef}
              type="button"
              data-modular-focus-close="true"
              aria-label="sair do modo foco"
              title="Sair do foco (Esc)"
              onClick={event => {
                event.stopPropagation();
                onFocusPanel(null);
              }}
              className="pulso-modular-focus-close"
            >
              <Minimize2 size={11} strokeWidth={1.5} />
              <span>sair do foco</span>
              <X size={11} strokeWidth={1.5} />
            </button>
          </div>
        </>
      )}

      {!focusedPanel && geometry.resizerChatX !== null && (
        <ModularColumnResizer
          boundary="chat"
          x={geometry.resizerChatX}
          valueNow={geometry.chatPercent}
          label={
            geometry.benchVisible
              ? 'Redimensionar conversa e bancada'
              : 'Redimensionar conversa e MESA'
          }
          onResize={onResize}
          onNudge={onNudge}
          onReset={handleResetBoundary}
          onDraggingChange={onDraggingChange}
        />
      )}

      {!focusedPanel && geometry.resizerMesaX !== null && (
        <ModularColumnResizer
          boundary="mesa"
          x={geometry.resizerMesaX}
          valueNow={100 - geometry.mesaPercent}
          label={
            geometry.rightSeparatorTarget === 'companion'
              ? 'Redimensionar bancada e segunda bancada'
              : 'Redimensionar bancada e MESA'
          }
          onResize={onResize}
          onNudge={onNudge}
          onReset={handleResetBoundary}
          onDraggingChange={onDraggingChange}
        />
      )}

      {/* Chat panel discreet controls: focus + equal preset + collapse */}
      {!focusedPanel && geometry.chatVisible && (
        <div
          data-modular-chat-controls="true"
          className="pulso-modular-pane-whisper hidden md:flex"
          style={{
            left: `${Math.max(120, Math.round(geometry.chatLeft + geometry.chatWidth - 8))}px`,
            transform: 'translateX(-100%)',
            top: 'var(--pulso-chat-controls-top, 4rem)',
          }}
        >
          {geometry.canCollapseChat && isTwoPane && (
            <button
              type="button"
              aria-label="dividir em metades iguais"
              title="Metades iguais (50 / 50)"
              onClick={event => {
                event.stopPropagation();
                onApplyPreset('halves');
              }}
              className="pulso-modular-whisper-btn"
            >
              1/2
            </button>
          )}
          {geometry.canCollapseChat && isThreePane && (
            <button
              type="button"
              aria-label="dividir em terços iguais"
              title="Terços iguais (33 / 33 / 33)"
              onClick={event => {
                event.stopPropagation();
                onApplyPreset('thirds');
              }}
              className="pulso-modular-whisper-btn"
            >
              1/3
            </button>
          )}
          <button
            type="button"
            data-modular-focus-trigger="chat"
            aria-label="focar conversa"
            aria-pressed={false}
            title="Focar conversa no centro"
            onClick={event => {
              event.stopPropagation();
              onFocusPanel('chat');
            }}
            className="pulso-modular-whisper-btn"
          >
            <Maximize2 size={11} strokeWidth={1.5} />
          </button>
          {!hasSplitChats && <button type="button" data-modular-close-panel="chat" aria-label="fechar conversa" title="Fechar esta conversa" onClick={event=>{event.stopPropagation();onCloseChat();}} className="pulso-modular-whisper-btn"><X size={13} strokeWidth={1.5}/></button>}
          {geometry.canCollapseChat && (
            <button
              type="button"
              aria-label="recolher conversa"
              title="Recolher coluna de conversa"
              onClick={event => {
                event.stopPropagation();
                onToggleChatCollapse();
              }}
              className="pulso-modular-whisper-btn"
            >
              <ChevronLeft size={12} strokeWidth={1.5} />
            </button>
          )}
        </div>
      )}

      {/* Primary bench discreet controls: visible + companion trigger (Studio EIXO+VERBO) + focus */}
      {!focusedPanel && geometry.benchVisible && (
        <div
          data-modular-bench-controls="true"
          className="pulso-modular-pane-whisper hidden md:flex"
          style={{
            left: `${Math.max(
              geometry.benchLeft + 8,
              Math.round(
                geometry.benchLeft
                  + geometry.benchWidth
                  - (eligibleCompanion && !geometry.companionVisible ? 148 : 68),
              ),
            )}px`,
          }}
        >
          {eligibleCompanion && companionIdentity && !geometry.companionVisible && (
            <button
              type="button"
              data-modular-add-companion-inline={eligibleCompanion}
              aria-label={`adicionar ${companionIdentity.name} ao lado`}
              title={`Abrir ${companionIdentity.name} em coluna independente ao lado`}
              onClick={event => {
                event.stopPropagation();
                onAddCompanion(eligibleCompanion);
              }}
              className="pulso-modular-whisper-btn pulso-modular-whisper-pill"
            >
              <Plus size={10} strokeWidth={1.5} />
              <span>{companionIdentity.name}</span>
            </button>
          )}
          <button
            type="button"
            data-modular-focus-trigger="bench"
            aria-label="focar bancada"
            aria-pressed={false}
            title="Focar bancada no centro"
            onClick={event => {
              event.stopPropagation();
              onFocusPanel('bench');
            }}
            className="pulso-modular-whisper-btn"
          >
            <Maximize2 size={11} strokeWidth={1.5} />
          </button>
          <button type="button" data-modular-close-panel="bench" aria-label="fechar bancada" onClick={event=>{event.stopPropagation();onCloseBench();}} className="pulso-modular-whisper-btn"><X size={13} strokeWidth={1.5}/></button>
        </div>
      )}

      {/* Companion bench discreet focus control */}
      {!focusedPanel && geometry.companionVisible && (
        <div
          data-modular-companion-controls="true"
          className="pulso-modular-pane-whisper hidden md:flex"
          style={{
            left: `${Math.max(
              geometry.companionLeft + 8,
              Math.round(geometry.companionLeft + geometry.companionWidth - 68),
            )}px`,
          }}
        >
          <button
            type="button"
            data-modular-focus-trigger="companion"
            aria-label="focar segunda bancada"
            aria-pressed={false}
            title="Focar segunda bancada no centro"
            onClick={event => {
              event.stopPropagation();
              onFocusPanel('companion');
            }}
            className="pulso-modular-whisper-btn"
          >
            <Maximize2 size={11} strokeWidth={1.5} />
          </button>
          <button type="button" data-modular-close-panel="companion" aria-label="fechar segunda bancada" onClick={event=>{event.stopPropagation();onCloseCompanion();}} className="pulso-modular-whisper-btn"><X size={13} strokeWidth={1.5}/></button>
        </div>
      )}

      {/* MESA discreet focus control */}
      {!focusedPanel && geometry.mesaVisible && geometry.mode !== 'browser-expanded' && (
        <div
          data-modular-mesa-controls="true"
          className="pulso-modular-pane-whisper hidden md:flex"
          style={{
            left: `${Math.max(
              geometry.mesaLeft + 8,
              Math.round(geometry.mesaLeft + geometry.mesaWidth - 36),
            )}px`,
          }}
        >
          <button
            type="button"
            data-modular-focus-trigger="mesa"
            aria-label="focar MESA"
            aria-pressed={false}
            title="Focar MESA no centro"
            onClick={event => {
              event.stopPropagation();
              onFocusPanel('mesa');
            }}
            className="pulso-modular-whisper-btn"
          >
            <Maximize2 size={11} strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* When chat is collapsed in bench-mesa 2-pane, keep equal halves accessible unobtrusively */}
      {!focusedPanel && geometry.mode === 'bench-mesa' && geometry.resizerMesaX !== null && (
        <div
          className="pulso-modular-pane-whisper hidden md:flex"
          style={{ left: `${Math.max(36, Math.round(geometry.resizerMesaX - 72))}px` }}
        >
          <button
            type="button"
            aria-label="dividir painéis em metades iguais"
            title="Metades iguais (50 / 50)"
            onClick={event => {
              event.stopPropagation();
              onApplyPreset('halves');
            }}
            className="pulso-modular-whisper-btn"
          >
            1/2
          </button>
        </div>
      )}

      {/* Restore collapsed chat edge tab */}
      {!focusedPanel && geometry.canCollapseChat && !geometry.chatVisible && geometry.mode !== 'browser-expanded' && (
        <button
          type="button"
          data-modular-restore-chat="true"
          aria-label="restaurar conversa"
          title="Restaurar coluna de conversa"
          onClick={event => {
            event.stopPropagation();
            onToggleChatCollapse();
          }}
          className="pulso-modular-edge-tab pulso-modular-edge-tab-left hidden md:flex"
        >
          <ChevronRight size={11} strokeWidth={1.5} />
          <span>chat</span>
        </button>
      )}
    </>
  );
}
