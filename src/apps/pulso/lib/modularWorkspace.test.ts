import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyModularPreset,
  companionPairForBench,
  canOpenCompanion,
  computeModularColumns,
  DEFAULT_MODULAR_LAYOUT,
  MODULAR_COLLAPSED_TAB_WIDTH,
  MODULAR_MIN_BENCH_WIDTH,
  MODULAR_MIN_CHAT_WIDTH,
  MODULAR_MIN_MESA_WIDTH,
  MODULAR_RAIL_WIDTH,
  nudgeModularBoundary,
  resizeModularBoundary,
  sanitizeModularLayout,
} from './modularWorkspaceLayout';
import {
  loadWorkspaceSnapshot,
  saveWorkspaceSnapshot,
  toRestorableMesaArtifact,
  validateWorkspaceSnapshot,
  WORKSPACE_SNAPSHOT_VERSION,
  workspaceSnapshotStorageKey,
  type AmbienteWorkspaceSnapshot,
  type SnapshotStorageAdapter,
} from './ambienteWorkspaceSnapshot';
import { OWNER_PROFILE, type ClientProfile } from './clientProfiles';

function createMemoryStorage(): SnapshotStorageAdapter & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

const CLIENT_BRUNO: ClientProfile = {
  ...OWNER_PROFILE,
  id: 'bruno',
  name: 'BRUNO',
  businessName: 'Bruno Pilot',
  kind: 'client',
  ambienteIds: ['business'],
  contextIds: ['client_bruno_main', 'client_bruno_ops'],
  areaIds: ['client_bruno_area'],
  access: 'member-pilot',
};

describe('modularWorkspaceLayout', () => {
  it('closes the last chat without deleting its restorable geometry', () => {
    const geom = computeModularColumns(
      1440,
      { hasBench: false, hasMesa: false },
      { ...DEFAULT_MODULAR_LAYOUT, chatCollapsed: true },
    );
    assert.equal(geom.mode, 'solo-chat');
    assert.equal(geom.chatVisible, false);
    assert.equal(geom.canCollapseChat, true);
    assert.equal(geom.benchVisible, false);
    assert.equal(geom.mesaVisible, false);
    assert.equal(geom.chatWidth, 1440 - MODULAR_RAIL_WIDTH);
    assert.equal(geom.resizerChatX, null);
    assert.equal(geom.resizerMesaX, null);
  });

  it('lays out 2-column chat + bench with strict min-width clamping', () => {
    const geom = computeModularColumns(
      1440,
      { hasBench: true, hasMesa: false },
      { ...DEFAULT_MODULAR_LAYOUT, chatBenchRatio: 0.05 },
    );
    assert.equal(geom.mode, 'chat-bench');
    assert.equal(geom.chatWidth >= MODULAR_MIN_CHAT_WIDTH, true);
    assert.equal(geom.benchWidth >= MODULAR_MIN_BENCH_WIDTH, true);
    assert.equal(geom.chatWidth + geom.benchWidth, geom.usableWidth);
    assert.equal(geom.benchLeft, geom.chatLeft + geom.chatWidth);
    assert.equal(geom.resizerChatX, geom.benchLeft);
    assert.equal(geom.resizerMesaX, null);
  });

  it('lays out 3-column chat | bench | MESA beside each other without overlapping the rail', () => {
    const viewport = 1920;
    const geom = computeModularColumns(
      viewport,
      { hasBench: true, hasMesa: true },
      DEFAULT_MODULAR_LAYOUT,
    );
    assert.equal(geom.mode, 'three-col');
    assert.equal(geom.chatVisible, true);
    assert.equal(geom.benchVisible, true);
    assert.equal(geom.mesaVisible, true);
    assert.equal(geom.chatWidth >= MODULAR_MIN_CHAT_WIDTH, true);
    assert.equal(geom.benchWidth >= MODULAR_MIN_BENCH_WIDTH, true);
    assert.equal(geom.mesaWidth >= MODULAR_MIN_MESA_WIDTH, true);
    assert.equal(geom.benchLeft, geom.chatLeft + geom.chatWidth);
    assert.equal(geom.mesaLeft, geom.benchLeft + geom.benchWidth);
    assert.equal(geom.mesaLeft + geom.mesaWidth + MODULAR_RAIL_WIDTH, viewport);
    assert.equal(geom.resizerChatX, geom.benchLeft);
    assert.equal(geom.resizerMesaX, geom.mesaLeft);
  });

  it('scales minimums cleanly on narrow desktop viewports so 3 columns never overflow', () => {
    const viewport = 800;
    const geom = computeModularColumns(
      viewport,
      { hasBench: true, hasMesa: true },
      DEFAULT_MODULAR_LAYOUT,
    );
    assert.equal(geom.mode, 'three-col');
    assert.equal(geom.chatWidth > 0 && geom.benchWidth > 0 && geom.mesaWidth > 0, true);
    assert.equal(geom.chatWidth + geom.benchWidth + geom.mesaWidth, geom.usableWidth);
    assert.equal(geom.mesaLeft + geom.mesaWidth + MODULAR_RAIL_WIDTH, viewport);
  });

  it('clamps pointer drag and keyboard nudges within valid bounds', () => {
    const flags = { hasBench: true, hasMesa: true };
    const pushedFarRight = resizeModularBoundary(1440, flags, DEFAULT_MODULAR_LAYOUT, 'chat', 1400);
    const geomAfterDrag = computeModularColumns(1440, flags, pushedFarRight);
    assert.equal(geomAfterDrag.benchWidth >= MODULAR_MIN_BENCH_WIDTH, true);
    assert.equal(geomAfterDrag.mesaWidth >= MODULAR_MIN_MESA_WIDTH, true);

    const nudged = nudgeModularBoundary(1440, flags, DEFAULT_MODULAR_LAYOUT, 'mesa', -48);
    const geomBefore = computeModularColumns(1440, flags, DEFAULT_MODULAR_LAYOUT);
    const geomAfter = computeModularColumns(1440, flags, nudged);
    assert.equal(geomAfter.mesaWidth > geomBefore.mesaWidth, true);
    assert.equal(geomAfter.chatWidth + geomAfter.benchWidth + geomAfter.mesaWidth, geomAfter.usableWidth);
  });

  it('applies equal halves and equal thirds presets cleanly', () => {
    const halvesLayout = applyModularPreset({ hasBench: true, hasMesa: false }, DEFAULT_MODULAR_LAYOUT, 'halves');
    const halvesGeom = computeModularColumns(1440, { hasBench: true, hasMesa: false }, halvesLayout);
    assert.equal(Math.abs(halvesGeom.chatWidth - halvesGeom.benchWidth) <= 1, true);

    const thirdsLayout = applyModularPreset({ hasBench: true, hasMesa: true }, DEFAULT_MODULAR_LAYOUT, 'thirds');
    const thirdsGeom = computeModularColumns(1500, { hasBench: true, hasMesa: true }, thirdsLayout);
    assert.equal(Math.abs(thirdsGeom.chatWidth - thirdsGeom.benchWidth) <= 2, true);
    assert.equal(Math.abs(thirdsGeom.benchWidth - thirdsGeom.mesaWidth) <= 2, true);
  });

  it('reserves collapsed edge tab space when chat or MESA is collapsed', () => {
    const benchOnly = computeModularColumns(
      1440,
      { hasBench: true, hasMesa: false },
      { ...DEFAULT_MODULAR_LAYOUT, chatCollapsed: true },
    );
    assert.equal(benchOnly.mode, 'bench-only');
    assert.equal(benchOnly.benchLeft, MODULAR_COLLAPSED_TAB_WIDTH);
    assert.equal(benchOnly.benchWidth, 1440 - MODULAR_RAIL_WIDTH - MODULAR_COLLAPSED_TAB_WIDTH);

    const mesaCollapsed = computeModularColumns(
      1440,
      { hasBench: true, hasMesa: true },
      { ...DEFAULT_MODULAR_LAYOUT, mesaCollapsed: true },
    );
    assert.equal(mesaCollapsed.mode, 'chat-bench');
    assert.equal(mesaCollapsed.usableWidth, 1440 - MODULAR_RAIL_WIDTH - MODULAR_COLLAPSED_TAB_WIDTH);
  });

  it('sanitizes invalid or NaN layout ratios safely', () => {
    const clean = sanitizeModularLayout({
      chatCollapsed: 'yes',
      chatBenchRatio: Number.NaN,
      chatMesaRatio: 99,
      threeColChatRatio: 0.6,
      threeColMesaRatio: 0.6,
    });
    assert.equal(clean.chatCollapsed, false);
    assert.equal(clean.chatBenchRatio, DEFAULT_MODULAR_LAYOUT.chatBenchRatio);
    assert.equal(clean.chatMesaRatio, DEFAULT_MODULAR_LAYOUT.chatMesaRatio);
    assert.equal(clean.threeColChatRatio, DEFAULT_MODULAR_LAYOUT.threeColChatRatio);
    assert.equal(clean.threeColMesaRatio, DEFAULT_MODULAR_LAYOUT.threeColMesaRatio);
    assert.equal(clean.benchCollapsed, false);
  });

  it('keeps explicit chat collapse while a bench is hidden and restores exact geometry', () => {
    const baseLayout = { ...DEFAULT_MODULAR_LAYOUT, chatBenchRatio: 0.41 };
    const openGeom = computeModularColumns(1440, { hasBench: true, hasMesa: false }, baseLayout);
    assert.equal(openGeom.mode, 'chat-bench');

    const collapsedGeom = computeModularColumns(
      1440,
      { hasBench: true, hasMesa: false },
      { ...baseLayout, benchCollapsed: true, chatCollapsed: true },
    );
    // Both closed surfaces stay hidden; the persistent restore tab remains available.
    assert.equal(collapsedGeom.mode, 'solo-chat');
    assert.equal(collapsedGeom.benchVisible, false);
    assert.equal(collapsedGeom.chatVisible, false);
    assert.equal(collapsedGeom.canCollapseChat, true);

    // When MESA is open and bench is collapsed, Chat + MESA share the space cleanly.
    const chatMesaGeom = computeModularColumns(
      1440,
      { hasBench: true, hasMesa: true },
      { ...baseLayout, benchCollapsed: true },
    );
    assert.equal(chatMesaGeom.mode, 'chat-mesa');
    assert.equal(chatMesaGeom.benchVisible, false);
    assert.equal(chatMesaGeom.mesaVisible, true);

    // Uncollapsing restores the exact prior pixel widths.
    const restoredGeom = computeModularColumns(1440, { hasBench: true, hasMesa: false }, baseLayout);
    assert.equal(restoredGeom.chatWidth, openGeom.chatWidth);
    assert.equal(restoredGeom.benchWidth, openGeom.benchWidth);
  });

  it('restricts two-bench companion pilot strictly to Studio EIXO + VERBO', () => {
    assert.equal(companionPairForBench('studio', 'eixo'), 'verbo');
    assert.equal(companionPairForBench('studio', 'verbo'), 'eixo');
    assert.equal(companionPairForBench('studio', 'forma'), null);
    assert.equal(companionPairForBench('studio', 'ritmo'), null);
    assert.equal(companionPairForBench('studio', 'eco'), null);
    // Business must NEVER gain VERBO as companion.
    assert.equal(companionPairForBench('business', 'eixo'), null);
    assert.equal(companionPairForBench('business', 'verbo'), null);
    assert.equal(companionPairForBench('self', 'eixo'), null);
    assert.equal(companionPairForBench('home', 'eixo'), null);
    assert.equal(companionPairForBench('out', 'eixo'), null);
  });

  it('lays out Studio companion coexistence across 3-col, chat-collapsed 2-col, and 4-surface modes without overflow', () => {
    const viewport = 1600;
    const threeCol = computeModularColumns(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: false },
      DEFAULT_MODULAR_LAYOUT,
    );
    assert.equal(threeCol.mode, 'three-col');
    assert.equal(threeCol.chatVisible, true);
    assert.equal(threeCol.benchVisible, true);
    assert.equal(threeCol.companionVisible, true);
    assert.equal(threeCol.mesaVisible, false);
    assert.equal(threeCol.rightSeparatorTarget, 'companion');
    assert.equal(threeCol.companionLeft, threeCol.benchLeft + threeCol.benchWidth);
    assert.equal(threeCol.companionLeft + threeCol.companionWidth + MODULAR_RAIL_WIDTH, viewport);

    // Nudging right separator adjusts primary bench vs companion cleanly.
    const resized = nudgeModularBoundary(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: false },
      DEFAULT_MODULAR_LAYOUT,
      'mesa',
      -48,
    );
    const resizedGeom = computeModularColumns(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: false },
      resized,
    );
    assert.equal(resizedGeom.companionWidth > threeCol.companionWidth, true);
    assert.equal(resizedGeom.companionLeft + resizedGeom.companionWidth + MODULAR_RAIL_WIDTH, viewport);

    // Chat collapsed + Bench + Companion = clean 2-pane split with left restore tab.
    const twoBench = computeModularColumns(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: false },
      { ...DEFAULT_MODULAR_LAYOUT, chatCollapsed: true },
    );
    assert.equal(twoBench.mode, 'bench-mesa');
    assert.equal(twoBench.chatVisible, false);
    assert.equal(twoBench.benchVisible, true);
    assert.equal(twoBench.companionVisible, true);
    assert.equal(twoBench.benchLeft, MODULAR_COLLAPSED_TAB_WIDTH);
    assert.equal(twoBench.companionLeft, twoBench.benchLeft + twoBench.benchWidth);
    assert.equal(twoBench.companionLeft + twoBench.companionWidth + MODULAR_RAIL_WIDTH, viewport);

    // 4-surface coexistence: Chat | Primary Bench | Companion Bench | MESA.
    const fourSurface = computeModularColumns(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: true },
      DEFAULT_MODULAR_LAYOUT,
    );
    assert.equal(fourSurface.mode, 'three-col');
    assert.equal(fourSurface.chatVisible, true);
    assert.equal(fourSurface.benchVisible, true);
    assert.equal(fourSurface.companionVisible, true);
    assert.equal(fourSurface.mesaVisible, true);
    assert.equal(fourSurface.rightSeparatorTarget, 'mesa');
    assert.equal(fourSurface.benchWidth > 0 && fourSurface.companionWidth > 0 && fourSurface.mesaWidth > 0, true);
    assert.equal(fourSurface.companionLeft, fourSurface.benchLeft + fourSurface.benchWidth);
    assert.equal(fourSurface.mesaLeft, fourSurface.companionLeft + fourSurface.companionWidth);
    assert.equal(fourSurface.mesaLeft + fourSurface.mesaWidth + MODULAR_RAIL_WIDTH, viewport);

    // Non-destructive primary bench collapse also hides companion without blank screen.
    const hiddenPair = computeModularColumns(
      viewport,
      { hasBench: true, hasCompanion: true, hasMesa: false },
      { ...DEFAULT_MODULAR_LAYOUT, benchCollapsed: true },
    );
    assert.equal(hiddenPair.benchVisible, false);
    assert.equal(hiddenPair.companionVisible, false);
    assert.equal(hiddenPair.mode, 'solo-chat');
  });
});

describe('ambienteWorkspaceSnapshot', () => {
  it('scopes storage keys per profile and per Ambiente', () => {
    const feKey = workspaceSnapshotStorageKey('fe', 'business');
    const brunoKey = workspaceSnapshotStorageKey('bruno', 'business');
    const feStudioKey = workspaceSnapshotStorageKey('fe', 'studio');
    assert.notEqual(feKey, brunoKey);
    assert.notEqual(feKey, feStudioKey);
  });

  it('round-trips a valid workspace snapshot including bench selection, split chats, ratios, and HTTPS PDF MESA', () => {
    const storage = createMemoryStorage();
    const allowedContextIds = new Set(['trabalho_modu', 'trabalho_despertar', 'sistema_pulso']);
    const snapshot: AmbienteWorkspaceSnapshot = {
      v: WORKSPACE_SNAPSHOT_VERSION,
      profileId: OWNER_PROFILE.id,
      ambiente: 'business',
      updatedAt: 1700000000000,
      benchId: 'eixo',
      benchContextId: 'trabalho_modu',
      benchSelection: { projectId: 'proj_123', taskId: 'task_9', tab: 'projects' },
      activeContextId: 'trabalho_modu',
      focusedPaneContextId: 'trabalho_despertar',
      secondaryContextIds: ['trabalho_despertar'],
      liveExpanded: true,
      layout: {
        ...DEFAULT_MODULAR_LAYOUT,
        chatBenchRatio: 0.42,
        threeColChatRatio: 0.32,
        threeColMesaRatio: 0.3,
      },
      mesaOpen: true,
      mesaCollapsed: false,
      mesaArtifact: {
        kind: 'pdf-attachment',
        id: 'pdf-att-1',
        title: 'relatorio.pdf',
        content: '',
        contextId: 'trabalho_modu',
        pdfAttachment: {
          id: 'att-1',
          name: 'relatorio.pdf',
          url: 'https://storage.example.com/relatorio.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 20480,
        },
      },
      browserOpen: false,
      browserCollapsed: false,
    };

    assert.equal(saveWorkspaceSnapshot(snapshot, storage), true);
    const restored = loadWorkspaceSnapshot(
      { profile: OWNER_PROFILE, ambiente: 'business', allowedContextIds },
      storage,
    );
    assert.ok(restored);
    assert.equal(restored.benchId, 'eixo');
    assert.equal(restored.benchContextId, 'trabalho_modu');
    assert.deepEqual(restored.benchSelection, { projectId: 'proj_123', taskId: 'task_9', tab: 'projects' });
    assert.equal(restored.activeContextId, 'trabalho_modu');
    assert.equal(restored.focusedPaneContextId, 'trabalho_despertar');
    assert.deepEqual(restored.secondaryContextIds, ['trabalho_despertar']);
    assert.equal(restored.layout.chatBenchRatio, 0.42);
    assert.equal(restored.mesaOpen, true);
    assert.equal(restored.mesaArtifact?.pdfAttachment?.url, 'https://storage.example.com/relatorio.pdf');
  });

  it('rejects cross-profile snapshots and unauthorized Ambientes', () => {
    const ownerSnapshot: AmbienteWorkspaceSnapshot = {
      v: WORKSPACE_SNAPSHOT_VERSION,
      profileId: OWNER_PROFILE.id,
      ambiente: 'business',
      updatedAt: 1,
      benchId: 'eixo',
      benchContextId: 'trabalho_modu',
      benchSelection: null,
      activeContextId: 'trabalho_modu',
      focusedPaneContextId: 'trabalho_modu',
      secondaryContextIds: [],
      liveExpanded: true,
      layout: DEFAULT_MODULAR_LAYOUT,
      mesaOpen: false,
      mesaCollapsed: false,
      mesaArtifact: null,
      browserOpen: false,
      browserCollapsed: false,
    };

    // Owner snapshot cannot load under client Bruno
    const crossProfile = validateWorkspaceSnapshot(ownerSnapshot, {
      profile: CLIENT_BRUNO,
      ambiente: 'business',
      allowedContextIds: new Set(['client_bruno_main', 'trabalho_modu']),
    });
    assert.equal(crossProfile, null);

    // Studio is not allowed for client Bruno
    const unauthorizedAmbiente = validateWorkspaceSnapshot(
      { ...ownerSnapshot, profileId: CLIENT_BRUNO.id, ambiente: 'studio' },
      {
        profile: CLIENT_BRUNO,
        ambiente: 'studio',
        allowedContextIds: new Set(['client_bruno_main']),
      },
    );
    assert.equal(unauthorizedAmbiente, null);
  });

  it('never falls back to a wrong bench or unrelated context when bench context is missing or disallowed', () => {
    const raw = {
      v: WORKSPACE_SNAPSHOT_VERSION,
      profileId: OWNER_PROFILE.id,
      ambiente: 'business',
      updatedAt: 1,
      benchId: 'eixo',
      benchContextId: 'archived_deleted_session',
      benchSelection: { projectId: 'proj_orphan' },
      activeContextId: 'trabalho_modu',
      focusedPaneContextId: 'trabalho_modu',
      secondaryContextIds: ['client_bruno_main'], // cross-profile session must be stripped!
      liveExpanded: true,
      layout: { ...DEFAULT_MODULAR_LAYOUT, chatCollapsed: true },
      mesaOpen: true,
      mesaCollapsed: false,
      mesaArtifact: {
        id: 'doc-1',
        title: 'Leak',
        content: 'secret',
        contextId: 'client_bruno_main', // cross-profile artifact must be stripped!
      },
      browserOpen: false,
      browserCollapsed: false,
    };

    const restored = validateWorkspaceSnapshot(raw, {
      profile: OWNER_PROFILE,
      ambiente: 'business',
      allowedContextIds: new Set(['trabalho_modu', 'client_bruno_main']),
    });
    assert.ok(restored);
    assert.equal(restored.benchId, null);
    assert.equal(restored.benchContextId, null);
    assert.equal(restored.benchSelection, null);
    assert.deepEqual(restored.secondaryContextIds, []);
    assert.equal(restored.mesaOpen, false);
    assert.equal(restored.mesaArtifact, null);
    // Prevent blank screen since bench and mesa were cleared
    assert.equal(restored.layout.chatCollapsed, false);
  });

  it('rejects benches that do not belong to the Ambiente and drops ephemeral blob PDF URLs', () => {
    const blobArtifact = toRestorableMesaArtifact({
      kind: 'pdf-attachment',
      id: 'pdf-local',
      title: 'local.pdf',
      content: '',
      pdfAttachment: {
        id: 'att-blob',
        name: 'local.pdf',
        url: 'blob:https://app.pulso/1234',
      },
    });
    assert.equal(blobArtifact, null);

    const restored = validateWorkspaceSnapshot(
      {
        v: WORKSPACE_SNAPSHOT_VERSION,
        profileId: OWNER_PROFILE.id,
        ambiente: 'business',
        updatedAt: 1,
        benchId: 'forma', // studio bench, not allowed in business!
        benchContextId: 'trabalho_modu',
        benchSelection: { sourceId: 'src_1' },
        activeContextId: 'trabalho_modu',
        focusedPaneContextId: 'trabalho_modu',
        secondaryContextIds: [],
        liveExpanded: true,
        layout: DEFAULT_MODULAR_LAYOUT,
        mesaOpen: false,
        mesaCollapsed: false,
        mesaArtifact: null,
        browserOpen: false,
        browserCollapsed: false,
      },
      {
        profile: OWNER_PROFILE,
        ambiente: 'business',
        allowedContextIds: new Set(['trabalho_modu']),
      },
    );
    assert.ok(restored);
    assert.equal(restored.benchId, null);
    assert.equal(restored.benchContextId, null);
    assert.equal(restored.benchSelection, null);
  });

  it('ignores corrupt JSON or unsupported schema versions gracefully', () => {
    const storage = createMemoryStorage();
    const key = workspaceSnapshotStorageKey(OWNER_PROFILE.id, 'business');
    storage.setItem(key, '{not-valid-json');
    assert.equal(
      loadWorkspaceSnapshot(
        { profile: OWNER_PROFILE, ambiente: 'business', allowedContextIds: new Set(['trabalho_modu']) },
        storage,
      ),
      null,
    );

    storage.setItem(key, JSON.stringify({ v: 99, profileId: OWNER_PROFILE.id, ambiente: 'business' }));
    assert.equal(
      loadWorkspaceSnapshot(
        { profile: OWNER_PROFILE, ambiente: 'business', allowedContextIds: new Set(['trabalho_modu']) },
        storage,
      ),
      null,
    );
  });

  it('round-trips valid Studio EIXO + VERBO companionBench and benchCollapsed state', () => {
    const storage = createMemoryStorage();
    const allowedContextIds = new Set(['pulso_studio', 'studio_despertar']);
    const snapshot: AmbienteWorkspaceSnapshot = {
      v: WORKSPACE_SNAPSHOT_VERSION,
      profileId: OWNER_PROFILE.id,
      ambiente: 'studio',
      updatedAt: 1700000000500,
      benchId: 'eixo',
      benchContextId: 'pulso_studio',
      benchSelection: { projectId: 'proj_studio_1', taskId: 'task_manual_7', tab: 'tasks' },
      companionBench: {
        id: 'verbo',
        contextId: 'studio_despertar',
        selection: { projectId: 'verbo_doc_42', pageId: 'page_2', tab: 'editor' },
      },
      activeContextId: 'pulso_studio',
      focusedPaneContextId: 'pulso_studio',
      secondaryContextIds: [],
      liveExpanded: true,
      layout: {
        ...DEFAULT_MODULAR_LAYOUT,
        benchCollapsed: true,
      },
      mesaOpen: false,
      mesaCollapsed: false,
      mesaArtifact: null,
      browserOpen: false,
      browserCollapsed: false,
    };

    assert.equal(saveWorkspaceSnapshot(snapshot, storage), true);
    const restored = loadWorkspaceSnapshot(
      { profile: OWNER_PROFILE, ambiente: 'studio', allowedContextIds },
      storage,
    );
    assert.ok(restored);
    assert.equal(restored.benchId, 'eixo');
    assert.deepEqual(restored.benchSelection, { projectId: 'proj_studio_1', taskId: 'task_manual_7', tab: 'tasks' });
    assert.equal(restored.layout.benchCollapsed, true);
    assert.deepEqual(restored.companionBench, {
      id: 'verbo',
      contextId: 'studio_despertar',
      selection: { projectId: 'verbo_doc_42', pageId: 'page_2', tab: 'editor' },
    });
  });

  it('strips companions outside Ambiente membership or cross-profile context', () => {
    const businessAttempt = validateWorkspaceSnapshot(
      {
        v: WORKSPACE_SNAPSHOT_VERSION,
        profileId: OWNER_PROFILE.id,
        ambiente: 'business',
        updatedAt: 2,
        benchId: 'eixo',
        benchContextId: 'trabalho_modu',
        benchSelection: null,
        companionBench: {
          id: 'verbo',
          contextId: 'trabalho_modu',
          selection: { projectId: 'verbo_1' },
        },
        activeContextId: 'trabalho_modu',
        focusedPaneContextId: 'trabalho_modu',
        secondaryContextIds: [],
        liveExpanded: true,
        layout: DEFAULT_MODULAR_LAYOUT,
        mesaOpen: false,
        mesaCollapsed: false,
        mesaArtifact: null,
        browserOpen: false,
        browserCollapsed: false,
      },
      {
        profile: OWNER_PROFILE,
        ambiente: 'business',
        allowedContextIds: new Set(['trabalho_modu']),
      },
    );
    assert.ok(businessAttempt);
    assert.equal(businessAttempt.benchId, 'eixo');
    assert.equal(businessAttempt.companionBench, null);

    const crossProfileCompanion = validateWorkspaceSnapshot(
      {
        v: WORKSPACE_SNAPSHOT_VERSION,
        profileId: OWNER_PROFILE.id,
        ambiente: 'studio',
        updatedAt: 3,
        benchId: 'eixo',
        benchContextId: 'pulso_studio',
        benchSelection: null,
        companionBench: {
          id: 'verbo',
          contextId: 'client_bruno_main', // cross-profile context must be stripped
          selection: { projectId: 'leak' },
        },
        activeContextId: 'pulso_studio',
        focusedPaneContextId: 'pulso_studio',
        secondaryContextIds: [],
        liveExpanded: true,
        layout: DEFAULT_MODULAR_LAYOUT,
        mesaOpen: false,
        mesaCollapsed: false,
        mesaArtifact: null,
        browserOpen: false,
        browserCollapsed: false,
      },
      {
        profile: OWNER_PROFILE,
        ambiente: 'studio',
        allowedContextIds: new Set(['pulso_studio', 'client_bruno_main']),
      },
    );
    assert.ok(crossProfileCompanion);
    assert.equal(crossProfileCompanion.companionBench, null);
  });
});


describe('explicit right-click companion permission', () => {
 it('reuses only distinct ready benches belonging to the current Ambiente', () => {
   assert.equal(canOpenCompanion('studio','eixo','forma'),true);
   assert.equal(canOpenCompanion('studio','ritmo','eco'),true);
   assert.equal(canOpenCompanion('business','eixo','trama'),true);
   assert.equal(canOpenCompanion('self','eixo','verbo'),true);
   assert.equal(canOpenCompanion('home','eixo','vinculo'),true);
   assert.equal(canOpenCompanion('out','eixo','verbo'),true);
   assert.equal(canOpenCompanion('business','eixo','verbo'),false);
   assert.equal(canOpenCompanion('studio','eixo','forja'),false);
   assert.equal(canOpenCompanion('home','eixo','lastro'),false);
   assert.equal(canOpenCompanion('studio','forma','forma'),false);
   assert.equal(canOpenCompanion('studio',null,'forma'),false);
 });
});
