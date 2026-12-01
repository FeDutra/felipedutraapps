import {assertScope, parseMiniappDocument, type Preview, type Scope, type RevisionRequest} from './miniappReview';
export type FormaProject = Scope & {artifactId:string; title:string; subtitle:string; source:string; version:string; skillRef:string; pages:(Preview & {title:string})[]};
export type FormaCatalog = {contextId:string; scope:Scope; projects:FormaProject[]};
export function parseFormaCatalog(value: unknown): FormaCatalog {
  const data=value as FormaCatalog & {schemaVersion:number};
  if(data?.schemaVersion!==1 || !data.contextId || !Array.isArray(data.projects))throw Error('invalid_catalog');
  for(const p of data.projects){
    assertScope(p,data.scope);
    if(!p.title || !p.version || !p.artifactId || !p.skillRef)throw Error('invalid_project');
    parseMiniappDocument('```pulso-miniapp\n'+JSON.stringify({schemaVersion:1,scope:data.scope,pages:p.pages})+'\n```');
    if(p.pages.some(page=>page.version!==p.version || page.artifactId!==p.artifactId))throw Error('invalid_project_version');
  }
  return data;
}
export function formaResultDocument(project:FormaProject,pageId:string) {
  const page=project.pages.find(p=>p.pageId===pageId);
  if(!page)throw Error('page_not_found');
  return '```pulso-miniapp\n'+JSON.stringify({schemaVersion:1,scope:{workspaceId:project.workspaceId,projectId:project.projectId},engine:page.engine,pages:[page]})+'\n```';
}
export function assertFormaRevision(request:RevisionRequest,project:FormaProject){
  assertScope(request,project);
  const page=project.pages.find(p=>p.pageId===request.pageId);
  if(!page || request.artifactId!==project.artifactId || request.baseVersion!==project.version)throw Error('revision_conflict');
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(request.id)||!request.instruction.trim()||request.instruction.length>10000||request.status!=='requested'||!['agent','preview'].includes(request.origin))throw Error('invalid_revision');
  if(!page.engine || JSON.stringify(request.engine)!==JSON.stringify(page.engine))throw Error('engine_mismatch');
}
export function formaRequestIdentity(request:RevisionRequest){
  return JSON.stringify([request.id,request.workspaceId,request.projectId,request.artifactId,request.baseVersion,request.pageId,request.instruction,request.origin,request.engine?.id,request.engine?.location,request.engine?.projectId]);
}
export function formaQueueStatus(status:string){
  if(['success','completed'].includes(status))return 'Resposta disponível na conversa. Confira a versão no motor.';
  if(['failed','error'].includes(status))return 'O processamento falhou. Consulte a conversa; o pedido continua registrado.';
  if(['running','processing_openclaw','accepted'].includes(status))return 'Em processamento pela conversa de origem.';
  return 'Pedido registrado na conversa. Execução ainda não comprovada.';
}
