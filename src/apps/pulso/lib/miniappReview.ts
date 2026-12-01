export type MiniappEngine = {id: 'open-design'; location: 'vps'; projectId: string};
export type Scope = { workspaceId: string; projectId: string };
export type Preview = Scope & { artifactId: string; version: string; pageId: string; url: string; kind: 'page' | 'image' | 'video' | 'pdf'; skillRef: string; html?: string; engine?: MiniappEngine };
export type RevisionRequest = Scope & { id: string; artifactId: string; baseVersion: string; pageId: string; instruction: string; origin: 'agent' | 'preview'; status: 'requested'; engine?: MiniappEngine; anchor?: string; timeSeconds?: number };
export type Model = Scope & { id: string; version: string; name: string; miniappId: string; skillRef: string; previewUrl: string; source: 'upload' | 'agent'; status: 'draft' | 'reviewed'; reusable: boolean };
export function assertScope(actual: Scope, expected: Scope) {
  if (!actual.workspaceId || !actual.projectId || actual.workspaceId !== expected.workspaceId || actual.projectId !== expected.projectId) throw new Error('context_mismatch');
}
export function previewUrl(value: string): string {
  // Only app-managed private routes; remote engines are adapted server-side.
  if (!value.startsWith('/api/miniapps/preview/') || /[\\?#]/.test(value) || /%|\.\./.test(value)) throw new Error('unmanaged_preview');
  return value;
}
export function requestRevision(preview: Preview, scope: Scope, input: { id: string; instruction: string; origin: RevisionRequest['origin']; anchor?: string; timeSeconds?: number }): RevisionRequest {
  assertScope(preview, scope);
  if (!preview.version || !preview.artifactId || !preview.pageId || !input.id || !input.instruction.trim()) throw new Error('missing_revision_context');
  if (!['agent', 'preview'].includes(input.origin)) throw new Error('invalid_origin');
  if (input.timeSeconds !== undefined && (preview.kind !== 'video' || !Number.isFinite(input.timeSeconds) || input.timeSeconds < 0)) throw new Error('invalid_time');
  return { ...scope, id: input.id, artifactId: preview.artifactId, baseVersion: preview.version, pageId: preview.pageId, instruction: input.instruction.trim(), origin: input.origin, status: 'requested', ...(preview.engine ? {engine:preview.engine} : {}), ...(input.anchor ? {anchor: input.anchor} : {}), ...(input.timeSeconds !== undefined ? {timeSeconds: input.timeSeconds} : {}) };
}
export function usableModels(models: Model[], scope: Scope, miniappId: string): Model[] {
  return models.filter(model => model.workspaceId === scope.workspaceId && model.projectId === scope.projectId && model.miniappId === miniappId && model.status === 'reviewed' && model.reusable && !!model.skillRef);
}
export function assertCurrentVersion(request: RevisionRequest, current: Preview) {
  assertScope(request, current);
  if (request.artifactId !== current.artifactId || request.baseVersion !== current.version || request.pageId !== current.pageId) throw new Error('revision_conflict');
}

// An explicit envelope, not arbitrary Markdown/HTML execution.
export function parseMiniappDocument(content: string): {scope: Scope; pages: Preview[]; engine?: MiniappEngine; readOnly?: boolean; notice?:string} | null {
  const match = content.trim().match(/^```pulso-miniapp\s*\n([\s\S]*?)\n```$/);
  if (!match) return null;
  if (match[1].length > 8_000_000) throw new Error('preview_too_large');
  const value = JSON.parse(match[1]);
  if (value.schemaVersion !== 1 || !value.scope?.workspaceId || !value.scope?.projectId || !Array.isArray(value.pages) || !value.pages.length || value.pages.length > 100) throw new Error('invalid_preview_document');
  if (value.sharedStyle !== undefined && typeof value.sharedStyle !== 'string') throw new Error('invalid_shared_style');
  if (value.engine !== undefined && (value.engine.id !== 'open-design' || value.engine.location !== 'vps' || typeof value.engine.projectId !== 'string' || !/^[a-z0-9][a-z0-9._-]{2,79}$/.test(value.engine.projectId))) throw new Error('invalid_engine_reference');
  if (value.readOnly !== undefined && typeof value.readOnly !== 'boolean') throw new Error('invalid_read_only');
  if(value.notice!==undefined&&(typeof value.notice!=='string'||value.notice.length>1000))throw new Error('invalid_preview_notice');
  const seen = new Set<string>();
  for (const page of value.pages) {
    assertScope(page, value.scope);
    if (!page.artifactId || !page.version || !page.pageId || !page.skillRef || seen.has(page.pageId)) throw new Error('invalid_preview_page');
    seen.add(page.pageId);
    if (!['page','image','video','pdf'].includes(page.kind)) throw new Error('invalid_preview_kind');
    if (page.html !== undefined) {
      if (page.kind !== 'page' || typeof page.html !== 'string') throw new Error('invalid_inline_page');
    } else previewUrl(page.url);
  }
  return {scope:value.scope, ...(value.notice?{notice:value.notice}:{}), ...(value.readOnly ? {readOnly:true} : {}), ...(value.engine ? {engine:value.engine} : {}), pages:value.pages.map((page: Preview) => ({...page, ...(value.engine ? {engine:value.engine} : {}), ...(page.html !== undefined && value.sharedStyle ? {html: '<meta name="viewport" content="width=device-width"><style>' + value.sharedStyle + '</style><main>' + page.html + '</main>'} : {})}))};
}
export function sandboxedPage(html: string): string {
  // CSP precedes all supplied markup; sandbox has no allow-* permissions.
  return '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; base-uri \'none\'; form-action \'none\'">' + html;
}

// Exact managed references only; never fetch an arbitrary URL supplied by a model.
export function miniappSource(content:string):{url:string;version?:string}|null{
 const value=content.trim();
 if(value==='<pulso-miniapp src="/api/miniapps/preview/mena-livva-v02" />')return {url:'/api/miniapps/preview/mena-livva-v02'};
 const canary=value.match(/^<pulso-miniapp src="\/forma-test-source\/" version="([a-f0-9]{64})" \/>$/);
 return canary?{url:'/forma-test-source/',version:canary[1]}:null;
}
