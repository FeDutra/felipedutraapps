import { isAmbiente, type AmbienteId } from './ambientes';
import { benchesForAmbiente, type DockBenchId } from './ambienteDocks';
import { contextInClientProfile, type ClientProfile } from './clientProfiles';
import {
  canOpenCompanion,
  DEFAULT_MODULAR_LAYOUT,
  sanitizeModularLayout,
  type CompanionPilotBenchId,
  type ModularLayoutState,
} from './modularWorkspaceLayout';
import type { MesaArtifact } from '../components/MesaPanel';

export const WORKSPACE_SNAPSHOT_VERSION = 1 as const;
export const WORKSPACE_SNAPSHOT_STORAGE_PREFIX = 'pulso:modular-os:v1:workspace:';
const MAX_MESA_CONTENT_CHARS = 60_000;

export interface RestorablePdfAttachment {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface RestorableMesaArtifact {
  kind?: MesaArtifact['kind'];
  id: string;
  title: string;
  content: string;
  contextId?: string;
  benchObject?: MesaArtifact['benchObject'];
  pdfAttachment?: RestorablePdfAttachment;
}

export interface BenchSelectionSnapshot {
  projectId?: string;
  sourceId?: string;
  tab?: string;
  recordId?: string;
  meetingId?: string;
  taskId?: string;
  pageId?: string;
  revision?: string;
}

export interface CompanionBenchSnapshot {
  id: CompanionPilotBenchId;
  contextId: string;
  selection: BenchSelectionSnapshot | null;
}

export interface AmbienteWorkspaceSnapshot {
  v: typeof WORKSPACE_SNAPSHOT_VERSION;
  profileId: string;
  ambiente: AmbienteId;
  updatedAt: number;
  benchId: DockBenchId | null;
  benchContextId: string | null;
  benchSelection: BenchSelectionSnapshot | null;
  companionBench?: CompanionBenchSnapshot | null;
  activeContextId: string | null;
  focusedPaneContextId: string | null;
  secondaryContextIds: string[];
  liveExpanded: boolean;
  layout: ModularLayoutState;
  mesaOpen: boolean;
  mesaCollapsed: boolean;
  mesaArtifact: RestorableMesaArtifact | null;
  browserOpen: boolean;
  browserCollapsed: boolean;
}

export interface SnapshotStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface ValidateSnapshotOptions {
  profile: ClientProfile;
  ambiente: AmbienteId;
  allowedContextIds: ReadonlySet<string>;
  allowedBenches?: readonly DockBenchId[];
}

export function workspaceSnapshotStorageKey(profileId: string, ambiente: AmbienteId): string {
  const safeProfile = String(profileId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${WORKSPACE_SNAPSHOT_STORAGE_PREFIX}${safeProfile}:${ambiente}`;
}

function safeString(value: unknown, maxLen = 240): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return undefined;
  return trimmed;
}

function isDurableHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^https?:\/\/.+/i.test(value.trim());
}

export function sanitizeBenchSelection(raw: unknown): BenchSelectionSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const cleaned: BenchSelectionSnapshot = {};
  const projectId = safeString(input.projectId, 160);
  const sourceId = safeString(input.sourceId, 160);
  const tab = safeString(input.tab, 80);
  const recordId = safeString(input.recordId, 160);
  const meetingId = safeString(input.meetingId, 160);
  const taskId = safeString(input.taskId, 160);
  const pageId = safeString(input.pageId, 160);
  const revision = safeString(input.revision, 160);

  if (projectId) cleaned.projectId = projectId;
  if (sourceId) cleaned.sourceId = sourceId;
  if (tab) cleaned.tab = tab;
  if (recordId) cleaned.recordId = recordId;
  if (meetingId) cleaned.meetingId = meetingId;
  if (taskId) cleaned.taskId = taskId;
  if (pageId) cleaned.pageId = pageId;
  if (revision) cleaned.revision = revision;

  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export function toRestorableMesaArtifact(artifact: MesaArtifact | null | undefined): RestorableMesaArtifact | null {
  if (!artifact || typeof artifact.id !== 'string' || typeof artifact.title !== 'string') return null;
  // Studio sources carry ephemeral access keys or blob preview URLs; skip persisting raw studioSource objects.
  if (artifact.kind === 'studio-source') return null;

  let pdfAttachment: RestorablePdfAttachment | undefined;
  if (artifact.pdfAttachment) {
    if (!isDurableHttpUrl(artifact.pdfAttachment.url)) return null;
    pdfAttachment = {
      id: artifact.pdfAttachment.id,
      name: artifact.pdfAttachment.name,
      url: artifact.pdfAttachment.url,
      mimeType: artifact.pdfAttachment.mimeType,
      sizeBytes: artifact.pdfAttachment.sizeBytes,
    };
  }

  const content = typeof artifact.content === 'string'
    ? artifact.content.slice(0, MAX_MESA_CONTENT_CHARS)
    : '';

  return {
    kind: artifact.kind,
    id: artifact.id,
    title: artifact.title.slice(0, 240),
    content,
    contextId: safeString(artifact.contextId, 160),
    benchObject: artifact.benchObject ? { ...artifact.benchObject } : undefined,
    pdfAttachment,
  };
}

function validateMesaArtifact(
  raw: unknown,
  profile: ClientProfile,
  allowedContextIds: ReadonlySet<string>,
): RestorableMesaArtifact | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const id = safeString(input.id, 180);
  const title = safeString(input.title, 240);
  if (!id || !title) return null;

  const contextId = safeString(input.contextId, 160);
  if (contextId && (!allowedContextIds.has(contextId) || !contextInClientProfile(contextId, profile))) {
    return null;
  }

  const allowedKinds = new Set([
    'response',
    'portable-package',
    'finance-reference',
    'bench-object',
    'pdf-attachment',
  ]);
  const kind = typeof input.kind === 'string' && allowedKinds.has(input.kind)
    ? (input.kind as RestorableMesaArtifact['kind'])
    : undefined;

  let benchObject: MesaArtifact['benchObject'] | undefined;
  if (input.benchObject && typeof input.benchObject === 'object') {
    const obj = input.benchObject as Record<string, unknown>;
    const bench = obj.bench;
    const sourceId = safeString(obj.sourceId, 160);
    const objContextId = safeString(obj.contextId, 160);
    const objAmbiente = obj.ambiente;
    const benchValid = bench === 'trama' || bench === 'vinculo' || bench === 'vetor';
    const ambienteValid = isAmbiente(objAmbiente) && profile.ambienteIds.includes(objAmbiente);
    if (!benchValid || !sourceId || !objContextId || !ambienteValid) return null;
    if (!allowedContextIds.has(objContextId) || !contextInClientProfile(objContextId, profile)) return null;
    benchObject = {
      bench,
      sourceId,
      contextId: objContextId,
      ambiente: objAmbiente,
    };
  } else if (kind === 'bench-object') {
    return null;
  }

  let pdfAttachment: RestorablePdfAttachment | undefined;
  if (input.pdfAttachment && typeof input.pdfAttachment === 'object') {
    const pdf = input.pdfAttachment as Record<string, unknown>;
    const pdfId = safeString(pdf.id, 180);
    const pdfName = safeString(pdf.name, 240);
    if (!pdfId || !pdfName || !isDurableHttpUrl(pdf.url)) return null;
    pdfAttachment = {
      id: pdfId,
      name: pdfName,
      url: pdf.url.trim(),
      mimeType: safeString(pdf.mimeType, 120),
      sizeBytes: typeof pdf.sizeBytes === 'number' && Number.isFinite(pdf.sizeBytes) && pdf.sizeBytes >= 0
        ? pdf.sizeBytes
        : undefined,
    };
  } else if (kind === 'pdf-attachment') {
    return null;
  }

  const content = typeof input.content === 'string'
    ? input.content.slice(0, MAX_MESA_CONTENT_CHARS)
    : '';

  return {
    kind,
    id,
    title,
    content,
    contextId,
    benchObject,
    pdfAttachment,
  };
}

/**
 * Validates and sanitizes a persisted snapshot against the current profile,
 * allowed Ambiente, allowed benches, and live session inventory.
 * Never restores cross-profile data or falls back to an unrelated bench/object.
 */
export function validateWorkspaceSnapshot(
  raw: unknown,
  options: ValidateSnapshotOptions,
): AmbienteWorkspaceSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const { profile, ambiente, allowedContextIds } = options;

  if (!profile.ambienteIds.includes(ambiente)) return null;
  if (input.v !== WORKSPACE_SNAPSHOT_VERSION) return null;
  if (input.profileId !== profile.id) return null;
  if (input.ambiente !== ambiente) return null;

  const allowedBenches = options.allowedBenches ?? benchesForAmbiente(ambiente);

  // Validate active & split conversation contexts strictly inside this profile
  const rawActiveId = safeString(input.activeContextId, 160);
  const activeContextId = rawActiveId && allowedContextIds.has(rawActiveId) && contextInClientProfile(rawActiveId, profile)
    ? rawActiveId
    : null;

  const rawSecondary = Array.isArray(input.secondaryContextIds) ? input.secondaryContextIds : [];
  const secondaryContextIds: string[] = [];
  for (const candidate of rawSecondary) {
    const id = safeString(candidate, 160);
    if (!id || id === activeContextId || secondaryContextIds.includes(id)) continue;
    if (!allowedContextIds.has(id) || !contextInClientProfile(id, profile)) continue;
    secondaryContextIds.push(id);
    if (secondaryContextIds.length >= 3) break;
  }

  const rawFocused = safeString(input.focusedPaneContextId, 160);
  const focusedPaneContextId = rawFocused && (rawFocused === activeContextId || secondaryContextIds.includes(rawFocused))
    ? rawFocused
    : activeContextId;

  // Validate bench & its source context together (no wrong-object fallback)
  let benchId: DockBenchId | null = null;
  let benchContextId: string | null = null;
  let benchSelection: BenchSelectionSnapshot | null = null;
  if (typeof input.benchId === 'string' && allowedBenches.includes(input.benchId as DockBenchId)) {
    const rawBenchCtx = safeString(input.benchContextId, 160);
    if (rawBenchCtx && allowedContextIds.has(rawBenchCtx) && contextInClientProfile(rawBenchCtx, profile)) {
      benchId = input.benchId as DockBenchId;
      benchContextId = rawBenchCtx;
      benchSelection = sanitizeBenchSelection(input.benchSelection);
    }
  }

  // Validate bounded companion bench (Studio EIXO+VERBO pilot only, strict profile/context check)
  let companionBench: CompanionBenchSnapshot | null = null;
  if (benchId && input.companionBench && typeof input.companionBench === 'object') {
    const rawComp = input.companionBench as Record<string, unknown>;
    const compCtx = safeString(rawComp.contextId, 160);
    if (
      typeof rawComp.id === "string"
      && canOpenCompanion(ambiente, benchId, rawComp.id as DockBenchId)
      && allowedBenches.includes(rawComp.id as DockBenchId)
      && compCtx
      && allowedContextIds.has(compCtx)
      && contextInClientProfile(compCtx, profile)
    ) {
      companionBench = {
        id: rawComp.id as DockBenchId,
        contextId: compCtx,
        selection: sanitizeBenchSelection(rawComp.selection),
      };
    }
  }

  // Validate MESA artifact strictly inside profile/session scope
  const mesaArtifact = validateMesaArtifact(input.mesaArtifact, profile, allowedContextIds);
  const mesaOpen = input.mesaOpen === true && mesaArtifact !== null;
  const mesaCollapsed = mesaOpen ? input.mesaCollapsed === true : false;
  const browserOpen = !mesaOpen && input.browserOpen === true;
  const browserCollapsed = browserOpen ? input.browserCollapsed === true : false;

  const layout = sanitizeModularLayout(input.layout);
  if (!benchId && layout.benchCollapsed) {
    layout.benchCollapsed = false;
  }
  // Prevent unreachable blank state if nothing else is visible
  const hasVisibleRightOrMid =
    (benchId !== null && !layout.benchCollapsed)
    || (mesaOpen && !mesaCollapsed)
    || (browserOpen && !browserCollapsed);
  // Invalid restored surfaces cannot strand the user in an inherited hidden state.
  if (!hasVisibleRightOrMid && (input.benchId && !benchId || input.mesaOpen && !mesaArtifact)) layout.chatCollapsed = false;
  // An intentionally closed last chat remains reachable through its restore tab.

  return {
    v: WORKSPACE_SNAPSHOT_VERSION,
    profileId: profile.id,
    ambiente,
    updatedAt: typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt) ? input.updatedAt : Date.now(),
    benchId,
    benchContextId,
    benchSelection,
    companionBench,
    activeContextId,
    focusedPaneContextId,
    secondaryContextIds,
    liveExpanded: input.liveExpanded === true,
    layout,
    mesaOpen,
    mesaCollapsed,
    mesaArtifact: mesaOpen ? mesaArtifact : null,
    browserOpen,
    browserCollapsed,
  };
}

export function createEmptyWorkspaceSnapshot(
  profileId: string,
  ambiente: AmbienteId,
): AmbienteWorkspaceSnapshot {
  return {
    v: WORKSPACE_SNAPSHOT_VERSION,
    profileId,
    ambiente,
    updatedAt: Date.now(),
    benchId: null,
    benchContextId: null,
    benchSelection: null,
    companionBench: null,
    activeContextId: null,
    focusedPaneContextId: null,
    secondaryContextIds: [],
    liveExpanded: true,
    layout: { ...DEFAULT_MODULAR_LAYOUT },
    mesaOpen: false,
    mesaCollapsed: false,
    mesaArtifact: null,
    browserOpen: false,
    browserCollapsed: false,
  };
}

function resolveStorage(storage?: SnapshotStorageAdapter | null): SnapshotStorageAdapter | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(
  snapshot: AmbienteWorkspaceSnapshot,
  storage?: SnapshotStorageAdapter | null,
): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    const key = workspaceSnapshotStorageKey(snapshot.profileId, snapshot.ambiente);
    target.setItem(key, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadWorkspaceSnapshot(
  options: ValidateSnapshotOptions,
  storage?: SnapshotStorageAdapter | null,
): AmbienteWorkspaceSnapshot | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const key = workspaceSnapshotStorageKey(options.profile.id, options.ambiente);
    const raw = target.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return validateWorkspaceSnapshot(parsed, options);
  } catch {
    return null;
  }
}
