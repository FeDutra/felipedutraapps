/** Native PULSO state. No executor, model or operating-system dependency. */
export interface WorkspaceScope { ownerId: string; profileId: string }
export interface WorkspaceSurface {
  id: string; kind: 'bench' | 'chat' | 'mesa'; app: string; contextId: string;
  ambiente: string; visible: boolean; projectId?: string; objectId?: string;
  revision?: string; title?: string; view?: string; dirty?: boolean;
  selection?: unknown; draft?: string; observedAt: number;
  capabilities: { state: boolean; text: boolean; pixels: boolean; write: boolean };
}
export interface LiveWorkspaceSnapshot {
  schema: 1; scope: WorkspaceScope; version: number; observedAt: number;
  attentionId: string | null; surfaces: WorkspaceSurface[];
  relations: Array<{workId: string; sources: Array<{app: string; projectId: string}>}>;
  visual: {status: 'unavailable'; reason: string};
}
export function securityScope(scope: WorkspaceScope) { return JSON.stringify([scope.ownerId, scope.profileId]); }
/** Bounded whitelist: never forward editor internals, HTML or source-provided instructions. */
export function referenceData(value: unknown, depth = 0): unknown {
  if (depth > 4 || value == null) return undefined;
  if (typeof value === 'string') return value.slice(0, 1600);
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  if (Array.isArray(value)) return value.slice(0, 12).map(v => referenceData(v, depth + 1));
  if (typeof value !== 'object') return undefined;
  const allowed = ['id','title','name','text','partId','pageId','taskId','projectId','revision','tab','dirty','selectedText','start','end','position','currentTime','duration','type','status'];
  return Object.fromEntries(Object.entries(value).filter(([key]) => allowed.includes(key)).map(([key,item]) => [key, referenceData(item, depth + 1)]));
}
export function snapshotWorkspace(scope: WorkspaceScope, surfaces: WorkspaceSurface[], attentionId: string | null,
  relations: LiveWorkspaceSnapshot['relations'] = [], version = 1): LiveWorkspaceSnapshot {
  const unique = [...new Map(surfaces.filter(s => s.contextId && s.id && s.app).map(s => [s.id,s])).values()].slice(0,12);
  return {schema:1, scope:{...scope}, version, observedAt:Math.max(0,...unique.map(s=>s.observedAt)),
    attentionId:unique.some(s=>s.id===attentionId) ? attentionId : null,
    surfaces:structuredClone(unique), relations:relations.filter(r=>r.sources.some(source=>unique.some(s=>s.app===source.app&&s.projectId===source.projectId))).slice(0,12),
    visual:{status:'unavailable',reason:'Estado e texto são conhecidos; pixels/composição ainda não estão sendo compartilhados.'}};
}
export interface WorkspaceTarget {scope: string; surfaceId: string; contextId: string; projectId: string; objectId: string; revision: string}
export function captureWorkspaceTarget(snapshot: LiveWorkspaceSnapshot): WorkspaceTarget | null {
  const surface=snapshot.surfaces.find(s=>s.id===snapshot.attentionId);
  if (!surface?.projectId || !surface.objectId || !surface.revision) return null;
  return {scope:securityScope(snapshot.scope),surfaceId:surface.id,contextId:surface.contextId,projectId:surface.projectId,objectId:surface.objectId,revision:surface.revision};
}
export function validateWorkspaceTarget(snapshot: LiveWorkspaceSnapshot, target: WorkspaceTarget) {
  const surface=snapshot.surfaces.find(s=>s.id===target.surfaceId);
  return securityScope(snapshot.scope)===target.scope && !!surface && !surface.dirty
    && surface.contextId===target.contextId && surface.projectId===target.projectId
    && surface.objectId===target.objectId && surface.revision===target.revision;
}
export function canContinueConversation(previous: {contextId:string;securityScope?:string}, next: {contextId:string;securityScope?:string}) {
  if (previous.securityScope || next.securityScope) return !!previous.securityScope && previous.securityScope===next.securityScope;
  return previous.contextId===next.contextId;
}

/** Only the authenticated shell's internally consistent native scope can bypass knowledge hydration. */
export function hasReadyNativeWorkspace(context: {securityScope?:string;surface?:unknown}|undefined) {
 const surface=context?.surface as Partial<LiveWorkspaceSnapshot>|undefined;
 return !!surface && surface.schema===1 && typeof surface.scope?.ownerId==='string' && surface.scope.ownerId.length>0
   && typeof surface.scope.profileId==='string' && surface.scope.profileId.length>0
   && context?.securityScope===securityScope(surface.scope) && Array.isArray(surface.surfaces);
}
