interface RequestRecord {
  id: string;
  contextId?: string;
  openclawSessionKey?: string;
  workerMeta?: {steeredIntoActiveRun?: boolean; parentRequestId?: string};
  openclawResult?: {meta?: {steeredIntoActiveRun?: boolean; parentRequestId?: string}};
}
/** Backend-proven edges only, same conversation/session; never inferred from text. */
export function presenceRequestContinuations(requests: RequestRecord[]) {
  const byId = new Map(requests.map(r => [r.id, r]));
  const links: {requestId: string; parentRequestId: string}[] = [];
  for (const request of requests) {
    const seen = new Set([request.id]);
    let current = request;
    for (let depth = 0; depth < 16; depth++) {
      const meta = current.workerMeta?.steeredIntoActiveRun === true ? current.workerMeta : current.openclawResult?.meta;
      if (meta?.steeredIntoActiveRun !== true || !meta.parentRequestId || seen.has(meta.parentRequestId)) break;
      const parent = byId.get(meta.parentRequestId);
      if (!parent || !current.contextId || parent.contextId !== current.contextId
        || !current.openclawSessionKey || parent.openclawSessionKey !== current.openclawSessionKey) break;
      links.push({requestId: request.id, parentRequestId: parent.id});
      seen.add(parent.id);
      current = parent;
    }
  }
  return links;
}
