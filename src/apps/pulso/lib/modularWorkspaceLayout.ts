/**
 * Pure desktop column geometry, clamping, drag/keyboard resizing, non-destructive
 * bench collapse, bounded Studio EIXO+VERBO companion pilot, and presets for
 * PULSO Modular OS. Strictly viewport-bounded: columns never overflow or
 * overlap the ultrathin right-side agent/device gutter.
 */

import type { AmbienteView } from './ambientes';
import { benchesForAmbiente, DOCK_BENCHES, type DockBenchId } from './ambienteDocks';

export const MODULAR_DESKTOP_MIN_WIDTH = 768;
export const MODULAR_RAIL_WIDTH = 88;
export const MODULAR_EDGE_GUTTER = 12;
export const MODULAR_COLLAPSED_TAB_WIDTH = 28;
export const MODULAR_MIN_CHAT_WIDTH = 280;
export const MODULAR_MIN_BENCH_WIDTH = 360;
export const MODULAR_MIN_MESA_WIDTH = 300;
export const MODULAR_KEYBOARD_STEP_PX = 24;
export const MODULAR_KEYBOARD_LARGE_STEP_PX = 64;

export type ModularFocusPanel = 'chat' | 'bench' | 'companion' | 'mesa';
export type CompanionPilotBenchId = DockBenchId;

export function canOpenCompanion(ambiente: AmbienteView, primary: DockBenchId | null, target: DockBenchId): boolean {
  const members = benchesForAmbiente(ambiente);
  return Boolean(primary && primary !== target && members.includes(primary) && members.includes(target) && DOCK_BENCHES[target]?.status === 'ready' && (target !== 'lastro' || ambiente === 'self' || ambiente === 'business'));
}

/**
 * Bounded two-bench coexistence pilot: EIXO + VERBO in Studio only
 * (both are already eligible in Studio via benchesForAmbiente).
 * Never alters Business or other Ambiente memberships.
 */
export function companionPairForBench(
  ambiente: AmbienteView,
  primaryBench: DockBenchId | null,
): CompanionPilotBenchId | null {
  if (ambiente !== 'studio' || !primaryBench) return null;
  if (primaryBench === 'eixo') return 'verbo';
  if (primaryBench === 'verbo') return 'eixo';
  return null;
}

export interface ModularLayoutState {
  chatCollapsed: boolean;
  benchCollapsed: boolean;
  mesaCollapsed: boolean;
  /** Fraction of usable width owned by Chat in 2-column Chat + Bench mode */
  chatBenchRatio: number;
  /** Fraction of usable width owned by Chat in 2-column Chat + MESA mode */
  chatMesaRatio: number;
  /** Fraction of usable width owned by Chat in 3-column mode */
  threeColChatRatio: number;
  /** Fraction of usable width owned by the 3rd column (MESA or Companion) in 3-column mode */
  threeColMesaRatio: number;
}

export const DEFAULT_MODULAR_LAYOUT: ModularLayoutState = {
  chatCollapsed: false,
  benchCollapsed: false,
  mesaCollapsed: false,
  chatBenchRatio: 0.36,
  chatMesaRatio: 0.5,
  threeColChatRatio: 0.3,
  threeColMesaRatio: 0.28,
};

export interface ModularSurfaceFlags {
  hasBench: boolean;
  hasCompanion?: boolean;
  hasMesa: boolean;
  browserExpanded?: boolean;
}

export type ModularLayoutMode =
  | 'solo-chat'
  | 'chat-bench'
  | 'chat-mesa'
  | 'bench-only'
  | 'mesa-only'
  | 'bench-mesa'
  | 'three-col'
  | 'browser-expanded';

export type ModularPreset = 'halves' | 'thirds' | 'focus-bench';

export interface ModularColumnGeometry {
  mode: ModularLayoutMode;
  railWidth: number;
  usableLeft: number;
  usableWidth: number;
  chatLeft: number;
  chatWidth: number;
  chatVisible: boolean;
  benchLeft: number;
  benchWidth: number;
  benchVisible: boolean;
  companionLeft: number;
  companionWidth: number;
  companionVisible: boolean;
  mesaLeft: number;
  mesaWidth: number;
  mesaVisible: boolean;
  /** X position of separator between Chat and Bench/MESA, or null if absent */
  resizerChatX: number | null;
  /** X position of separator between Bench and 3rd column (MESA or Companion), or null if absent */
  resizerMesaX: number | null;
  /** Whether the right separator currently controls Companion (no MESA) vs MESA */
  rightSeparatorTarget: 'mesa' | 'companion' | null;
  chatPercent: number;
  benchPercent: number;
  mesaPercent: number;
  canCollapseChat: boolean;
  canCollapseMesa: boolean;
}

function finiteRatio(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0.05 && value < 0.95
    ? value
    : fallback;
}

export function sanitizeModularLayout(raw: unknown): ModularLayoutState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MODULAR_LAYOUT };
  const input = raw as Partial<ModularLayoutState>;
  const threeColChatRatio = finiteRatio(input.threeColChatRatio, DEFAULT_MODULAR_LAYOUT.threeColChatRatio);
  const threeColMesaRatio = finiteRatio(input.threeColMesaRatio, DEFAULT_MODULAR_LAYOUT.threeColMesaRatio);
  const safeThreeChat = threeColChatRatio + threeColMesaRatio >= 0.85
    ? DEFAULT_MODULAR_LAYOUT.threeColChatRatio
    : threeColChatRatio;
  const safeThreeMesa = threeColChatRatio + threeColMesaRatio >= 0.85
    ? DEFAULT_MODULAR_LAYOUT.threeColMesaRatio
    : threeColMesaRatio;

  return {
    chatCollapsed: input.chatCollapsed === true,
    benchCollapsed: input.benchCollapsed === true,
    mesaCollapsed: input.mesaCollapsed === true,
    chatBenchRatio: finiteRatio(input.chatBenchRatio, DEFAULT_MODULAR_LAYOUT.chatBenchRatio),
    chatMesaRatio: finiteRatio(input.chatMesaRatio, DEFAULT_MODULAR_LAYOUT.chatMesaRatio),
    threeColChatRatio: safeThreeChat,
    threeColMesaRatio: safeThreeMesa,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (min > max) return Math.round((min + max) / 2);
  return Math.max(min, Math.min(max, value));
}

function scaledMins(usableWidth: number, mins: number[]): number[] {
  const sum = mins.reduce((acc, item) => acc + item, 0);
  if (sum <= 0 || sum <= usableWidth) return mins;
  const factor = usableWidth / sum;
  return mins.map(item => Math.max(120, Math.floor(item * factor)));
}

export function computeModularColumns(
  viewportWidth: number,
  flags: ModularSurfaceFlags,
  layoutInput: ModularLayoutState,
): ModularColumnGeometry {
  const layout = sanitizeModularLayout(layoutInput);
  const safeViewport = Math.max(MODULAR_DESKTOP_MIN_WIDTH, Math.floor(viewportWidth || 1280));
  const railWidth = MODULAR_RAIL_WIDTH;
  const hasBench = flags.hasBench;
  const benchVisible = hasBench && !layout.benchCollapsed;
  const companionVisible = Boolean(flags.hasCompanion && benchVisible);
  const hasMesa = flags.hasMesa;
  const mesaVisible = hasMesa && !layout.mesaCollapsed;
  const hasThirdCol = mesaVisible || companionVisible;
  const canCollapseChat = true;
  const chatVisible = !layout.chatCollapsed;

  if (flags.browserExpanded && hasMesa && !layout.mesaCollapsed) {
    const usableLeft = MODULAR_EDGE_GUTTER;
    const usableWidth = Math.max(320, safeViewport - railWidth - MODULAR_EDGE_GUTTER * 2);
    return {
      mode: 'browser-expanded',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: 0,
      chatWidth: 0,
      chatVisible: false,
      benchLeft: usableLeft,
      benchWidth: 0,
      benchVisible: false,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: usableLeft,
      mesaWidth: usableWidth,
      mesaVisible: true,
      resizerChatX: null,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent: 0,
      benchPercent: 0,
      mesaPercent: 100,
      canCollapseChat: true,
      canCollapseMesa: true,
    };
  }

  const leftInset = !chatVisible ? MODULAR_COLLAPSED_TAB_WIDTH : 0;
  const rightInset = railWidth + (hasMesa && layout.mesaCollapsed ? MODULAR_COLLAPSED_TAB_WIDTH : 0);
  const usableLeft = leftInset;
  const usableWidth = Math.max(320, safeViewport - leftInset - rightInset);

  // 1. Solo Chat (initial state or when bench is collapsed & no MESA)
  if (!benchVisible && !mesaVisible) {
    return {
      mode: 'solo-chat',
      railWidth,
      usableLeft: 0,
      usableWidth: Math.max(320, safeViewport - rightInset),
      chatLeft: 0,
      chatWidth: Math.max(320, safeViewport - rightInset),
      chatVisible,
      benchLeft: 0,
      benchWidth: 0,
      benchVisible: false,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: 0,
      mesaWidth: 0,
      mesaVisible: false,
      resizerChatX: null,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent: 100,
      benchPercent: 0,
      mesaPercent: 0,
      canCollapseChat: true,
      canCollapseMesa: hasMesa,
    };
  }

  // 2. Bench only (Chat collapsed, no Companion, no MESA visible)
  if (benchVisible && !chatVisible && !hasThirdCol) {
    return {
      mode: 'bench-only',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: 0,
      chatWidth: 0,
      chatVisible: false,
      benchLeft: usableLeft,
      benchWidth: usableWidth,
      benchVisible: true,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: 0,
      mesaWidth: 0,
      mesaVisible: false,
      resizerChatX: null,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent: 0,
      benchPercent: 100,
      mesaPercent: 0,
      canCollapseChat: true,
      canCollapseMesa: hasMesa,
    };
  }

  // 3. MESA only (Chat collapsed, no Bench visible)
  if (!benchVisible && !chatVisible && mesaVisible) {
    return {
      mode: 'mesa-only',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: 0,
      chatWidth: 0,
      chatVisible: false,
      benchLeft: 0,
      benchWidth: 0,
      benchVisible: false,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: usableLeft,
      mesaWidth: usableWidth,
      mesaVisible: true,
      resizerChatX: null,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent: 0,
      benchPercent: 0,
      mesaPercent: 100,
      canCollapseChat: true,
      canCollapseMesa: true,
    };
  }

  // 4. Two columns: Chat + Bench (no Companion, no MESA)
  if (chatVisible && benchVisible && !hasThirdCol) {
    const [minChat, minBench] = scaledMins(usableWidth, [MODULAR_MIN_CHAT_WIDTH, MODULAR_MIN_BENCH_WIDTH]);
    const chatWidth = clamp(Math.round(usableWidth * layout.chatBenchRatio), minChat, usableWidth - minBench);
    const benchWidth = usableWidth - chatWidth;
    const chatPercent = Math.round((chatWidth / usableWidth) * 100);
    return {
      mode: 'chat-bench',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: usableLeft,
      chatWidth,
      chatVisible: true,
      benchLeft: usableLeft + chatWidth,
      benchWidth,
      benchVisible: true,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: 0,
      mesaWidth: 0,
      mesaVisible: false,
      resizerChatX: usableLeft + chatWidth,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent,
      benchPercent: 100 - chatPercent,
      mesaPercent: 0,
      canCollapseChat: true,
      canCollapseMesa: hasMesa,
    };
  }

  // 5. Two columns: Chat + MESA (no visible Bench)
  if (chatVisible && !benchVisible && mesaVisible) {
    const [minChat, minMesa] = scaledMins(usableWidth, [MODULAR_MIN_CHAT_WIDTH, MODULAR_MIN_MESA_WIDTH]);
    const chatWidth = clamp(Math.round(usableWidth * layout.chatMesaRatio), minChat, usableWidth - minMesa);
    const mesaWidth = usableWidth - chatWidth;
    const chatPercent = Math.round((chatWidth / usableWidth) * 100);
    return {
      mode: 'chat-mesa',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: usableLeft,
      chatWidth,
      chatVisible,
      benchLeft: 0,
      benchWidth: 0,
      benchVisible: false,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: usableLeft + chatWidth,
      mesaWidth,
      mesaVisible: true,
      resizerChatX: usableLeft + chatWidth,
      resizerMesaX: null,
      rightSeparatorTarget: null,
      chatPercent,
      benchPercent: 0,
      mesaPercent: 100 - chatPercent,
      canCollapseChat: true,
      canCollapseMesa: true,
    };
  }

  // 6. Chat collapsed + Bench + (MESA and/or Companion)
  if (!chatVisible && benchVisible && hasThirdCol) {
    const [minBench, minRight] = scaledMins(usableWidth, [MODULAR_MIN_BENCH_WIDTH, MODULAR_MIN_MESA_WIDTH]);
    const rightRatio = clamp(layout.threeColMesaRatio / Math.max(0.2, 1 - layout.threeColChatRatio), 0.2, 0.65);
    const rightWidth = clamp(Math.round(usableWidth * rightRatio), minRight, usableWidth - minBench);
    const middleWidth = usableWidth - rightWidth;
    const benchPercent = Math.round((middleWidth / usableWidth) * 100);

    if (companionVisible && mesaVisible) {
      const primaryWidth = Math.floor(middleWidth / 2);
      const compWidth = middleWidth - primaryWidth;
      return {
        mode: 'bench-mesa',
        railWidth,
        usableLeft,
        usableWidth,
        chatLeft: 0,
        chatWidth: 0,
        chatVisible: false,
        benchLeft: usableLeft,
        benchWidth: primaryWidth,
        benchVisible: true,
        companionLeft: usableLeft + primaryWidth,
        companionWidth: compWidth,
        companionVisible: true,
        mesaLeft: usableLeft + middleWidth,
        mesaWidth: rightWidth,
        mesaVisible: true,
        resizerChatX: null,
        resizerMesaX: usableLeft + middleWidth,
        rightSeparatorTarget: 'mesa',
        chatPercent: 0,
        benchPercent,
        mesaPercent: 100 - benchPercent,
        canCollapseChat: true,
        canCollapseMesa: true,
      };
    }

    if (companionVisible && !mesaVisible) {
      return {
        mode: 'bench-mesa',
        railWidth,
        usableLeft,
        usableWidth,
        chatLeft: 0,
        chatWidth: 0,
        chatVisible: false,
        benchLeft: usableLeft,
        benchWidth: middleWidth,
        benchVisible: true,
        companionLeft: usableLeft + middleWidth,
        companionWidth: rightWidth,
        companionVisible: true,
        mesaLeft: 0,
        mesaWidth: 0,
        mesaVisible: false,
        resizerChatX: null,
        resizerMesaX: usableLeft + middleWidth,
        rightSeparatorTarget: 'companion',
        chatPercent: 0,
        benchPercent,
        mesaPercent: 100 - benchPercent,
        canCollapseChat: true,
        canCollapseMesa: hasMesa,
      };
    }

    return {
      mode: 'bench-mesa',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: 0,
      chatWidth: 0,
      chatVisible: false,
      benchLeft: usableLeft,
      benchWidth: middleWidth,
      benchVisible: true,
      companionLeft: 0,
      companionWidth: 0,
      companionVisible: false,
      mesaLeft: usableLeft + middleWidth,
      mesaWidth: rightWidth,
      mesaVisible: true,
      resizerChatX: null,
      resizerMesaX: usableLeft + middleWidth,
      rightSeparatorTarget: 'mesa',
      chatPercent: 0,
      benchPercent,
      mesaPercent: 100 - benchPercent,
      canCollapseChat: true,
      canCollapseMesa: true,
    };
  }

  // 7. Three columns: Chat | Bench | (MESA or Companion), or Chat | (Bench+Companion) | MESA
  const [minChat, minMiddle, minRight] = scaledMins(usableWidth, [
    MODULAR_MIN_CHAT_WIDTH,
    MODULAR_MIN_BENCH_WIDTH,
    MODULAR_MIN_MESA_WIDTH,
  ]);
  const rawChat = Math.round(usableWidth * layout.threeColChatRatio);
  const rawRight = Math.round(usableWidth * layout.threeColMesaRatio);
  const chatWidth = clamp(rawChat, minChat, usableWidth - minMiddle - minRight);
  const rightWidth = clamp(rawRight, minRight, usableWidth - chatWidth - minMiddle);
  const middleWidth = usableWidth - chatWidth - rightWidth;
  const chatPercent = Math.round((chatWidth / usableWidth) * 100);
  const rightPercent = Math.round((rightWidth / usableWidth) * 100);

  if (companionVisible && mesaVisible) {
    const primaryWidth = Math.floor(middleWidth / 2);
    const compWidth = middleWidth - primaryWidth;
    return {
      mode: 'three-col',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: usableLeft,
      chatWidth,
      chatVisible: true,
      benchLeft: usableLeft + chatWidth,
      benchWidth: primaryWidth,
      benchVisible: true,
      companionLeft: usableLeft + chatWidth + primaryWidth,
      companionWidth: compWidth,
      companionVisible: true,
      mesaLeft: usableLeft + chatWidth + middleWidth,
      mesaWidth: rightWidth,
      mesaVisible: true,
      resizerChatX: usableLeft + chatWidth,
      resizerMesaX: usableLeft + chatWidth + middleWidth,
      rightSeparatorTarget: 'mesa',
      chatPercent,
      benchPercent: Math.max(0, 100 - chatPercent - rightPercent),
      mesaPercent: rightPercent,
      canCollapseChat: true,
      canCollapseMesa: true,
    };
  }

  if (companionVisible && !mesaVisible) {
    return {
      mode: 'three-col',
      railWidth,
      usableLeft,
      usableWidth,
      chatLeft: usableLeft,
      chatWidth,
      chatVisible: true,
      benchLeft: usableLeft + chatWidth,
      benchWidth: middleWidth,
      benchVisible: true,
      companionLeft: usableLeft + chatWidth + middleWidth,
      companionWidth: rightWidth,
      companionVisible: true,
      mesaLeft: 0,
      mesaWidth: 0,
      mesaVisible: false,
      resizerChatX: usableLeft + chatWidth,
      resizerMesaX: usableLeft + chatWidth + middleWidth,
      rightSeparatorTarget: 'companion',
      chatPercent,
      benchPercent: Math.max(0, 100 - chatPercent - rightPercent),
      mesaPercent: rightPercent,
      canCollapseChat: true,
      canCollapseMesa: hasMesa,
    };
  }

  return {
    mode: 'three-col',
    railWidth,
    usableLeft,
    usableWidth,
    chatLeft: usableLeft,
    chatWidth,
    chatVisible: true,
    benchLeft: usableLeft + chatWidth,
    benchWidth: middleWidth,
    benchVisible: true,
    companionLeft: 0,
    companionWidth: 0,
    companionVisible: false,
    mesaLeft: usableLeft + chatWidth + middleWidth,
    mesaWidth: rightWidth,
    mesaVisible: true,
    resizerChatX: usableLeft + chatWidth,
    resizerMesaX: usableLeft + chatWidth + middleWidth,
    rightSeparatorTarget: 'mesa',
    chatPercent,
    benchPercent: Math.max(0, 100 - chatPercent - rightPercent),
    mesaPercent: rightPercent,
    canCollapseChat: true,
    canCollapseMesa: true,
  };
}

export function resizeModularBoundary(
  viewportWidth: number,
  flags: ModularSurfaceFlags,
  layoutInput: ModularLayoutState,
  boundary: 'chat' | 'mesa',
  nextClientX: number,
): ModularLayoutState {
  const layout = sanitizeModularLayout(layoutInput);
  const geom = computeModularColumns(viewportWidth, flags, layout);
  const usable = Math.max(1, geom.usableWidth);
  const relativeX = nextClientX - geom.usableLeft;

  if (boundary === 'chat') {
    if (geom.mode === 'chat-bench') {
      const [minChat, minBench] = scaledMins(usable, [MODULAR_MIN_CHAT_WIDTH, MODULAR_MIN_BENCH_WIDTH]);
      const nextChat = clamp(relativeX, minChat, usable - minBench);
      return { ...layout, chatBenchRatio: Number((nextChat / usable).toFixed(4)) };
    }
    if (geom.mode === 'chat-mesa') {
      const [minChat, minMesa] = scaledMins(usable, [MODULAR_MIN_CHAT_WIDTH, MODULAR_MIN_MESA_WIDTH]);
      const nextChat = clamp(relativeX, minChat, usable - minMesa);
      return { ...layout, chatMesaRatio: Number((nextChat / usable).toFixed(4)) };
    }
    if (geom.mode === 'three-col') {
      const [minChat, minBench, minRight] = scaledMins(usable, [
        MODULAR_MIN_CHAT_WIDTH,
        MODULAR_MIN_BENCH_WIDTH,
        MODULAR_MIN_MESA_WIDTH,
      ]);
      const currentRightWidth = geom.mesaVisible ? geom.mesaWidth : geom.companionWidth;
      const maxChat = usable - minBench - Math.max(minRight, currentRightWidth);
      const nextChat = clamp(relativeX, minChat, maxChat);
      return { ...layout, threeColChatRatio: Number((nextChat / usable).toFixed(4)) };
    }
    return layout;
  }

  // boundary === 'mesa' (controls 3rd column: MESA or Companion)
  if (geom.mode === 'bench-mesa') {
    const [minBench, minRight] = scaledMins(usable, [MODULAR_MIN_BENCH_WIDTH, MODULAR_MIN_MESA_WIDTH]);
    const nextBench = clamp(relativeX, minBench, usable - minRight);
    const nextRight = usable - nextBench;
    const shareOfRemaining = nextRight / usable;
    const scaledThreeMesa = clamp(
      Math.round(shareOfRemaining * (1 - layout.threeColChatRatio) * 10000) / 10000,
      0.15,
      0.6,
    );
    return { ...layout, threeColMesaRatio: scaledThreeMesa };
  }
  if (geom.mode === 'three-col') {
    const [minChat, minBench, minRight] = scaledMins(usable, [
      MODULAR_MIN_CHAT_WIDTH,
      MODULAR_MIN_BENCH_WIDTH,
      MODULAR_MIN_MESA_WIDTH,
    ]);
    const minRightBoundary = Math.max(minChat, geom.chatWidth) + minBench;
    const nextBoundary = clamp(relativeX, minRightBoundary, usable - minRight);
    const nextRight = usable - nextBoundary;
    return { ...layout, threeColMesaRatio: Number((nextRight / usable).toFixed(4)) };
  }
  return layout;
}

export function nudgeModularBoundary(
  viewportWidth: number,
  flags: ModularSurfaceFlags,
  layoutInput: ModularLayoutState,
  boundary: 'chat' | 'mesa',
  deltaPx: number,
): ModularLayoutState {
  const geom = computeModularColumns(viewportWidth, flags, layoutInput);
  const currentX = boundary === 'chat' ? geom.resizerChatX : geom.resizerMesaX;
  if (currentX === null) return sanitizeModularLayout(layoutInput);
  return resizeModularBoundary(viewportWidth, flags, layoutInput, boundary, currentX + deltaPx);
}

export function applyModularPreset(
  flags: ModularSurfaceFlags,
  layoutInput: ModularLayoutState,
  preset: ModularPreset,
): ModularLayoutState {
  const layout = sanitizeModularLayout(layoutInput);
  if (preset === 'halves') {
    if (flags.hasBench && !layout.benchCollapsed && (flags.hasMesa || flags.hasCompanion) && layout.chatCollapsed) {
      return {
        ...layout,
        mesaCollapsed: false,
        threeColMesaRatio: Number(((1 - layout.threeColChatRatio) * 0.5).toFixed(4)),
      };
    }
    return {
      ...layout,
      chatCollapsed: false,
      mesaCollapsed: flags.hasMesa ? false : layout.mesaCollapsed,
      chatBenchRatio: 0.5,
      chatMesaRatio: 0.5,
    };
  }
  if (preset === 'thirds') {
    return {
      ...layout,
      chatCollapsed: false,
      benchCollapsed: false,
      mesaCollapsed: false,
      threeColChatRatio: 0.3333,
      threeColMesaRatio: 0.3333,
    };
  }
  // focus-bench
  return {
    ...layout,
    chatCollapsed: false,
    benchCollapsed: false,
    chatBenchRatio: 0.28,
    threeColChatRatio: 0.25,
    threeColMesaRatio: 0.27,
  };
}
