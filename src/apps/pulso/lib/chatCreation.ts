/** A new chat always gets a new identity, regardless of label or loaded history. */
export function freshChatContextId(areaId: string, label: string): string {
  const slug = label.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 64) || 'chat';
  return `${areaId.replace(/^area_/, '')}_${slug}_${crypto.randomUUID()}`;
}
