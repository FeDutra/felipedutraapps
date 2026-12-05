import { conversationDate } from './chatRequestPresentation';
export interface ConversationAttachment { id: string; name: string; type: 'image'|'audio'|'video'|'pdf'|'generic'; mimeType: string; url: string; storagePath?: string; sizeBytes?: number; createdAt: Date; contextId: string; }

const safeAttachmentUrl = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = new URL(value);
    return ['http:', 'https:', 'blob:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const firstNonEmptyArray = (...values: unknown[]) => values.find(value => Array.isArray(value) && value.length > 0);

export const selectConversationAttachmentValue = (value: unknown) => {
  if (!value || typeof value !== 'object') return undefined;
  const request = value as Record<string, any>;
  const result = request.openclawResult && typeof request.openclawResult === 'object'
    ? request.openclawResult as Record<string, unknown>
    : {};
  return firstNonEmptyArray(
    result.attachments,
    result.responseAttachments,
    request.responseAttachments,
    request.requestType === 'active_message'
      && !request.originRequestId && !request.meta?.originRequestId
      && !(result.meta as Record<string, unknown> | undefined)?.originRequestId
      ? request.attachments : undefined,
  );
};

export const shouldOpenAttachmentGroup = (count:number) => count > 1;
export const downloadRequestStatus = (expected:number,emitted:number,failed:string[]) =>
  `${emitted} de ${expected} solicitações de download emitidas${failed.length?` · falharam: ${failed.join(', ')}`:' · confirme o salvamento no sistema'}`;

export const normalizeConversationAttachments = (value: unknown, contextId?: string | null): ConversationAttachment[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .filter((attachment): attachment is Record<string, unknown> => Boolean(attachment && typeof attachment === 'object'))
    .map((attachment, index) => {
      const mimeType = String(attachment.mimeType || attachment.mime || 'application/octet-stream');
      const declaredType = String(attachment.type || '').toLowerCase();
      const url = safeAttachmentUrl(attachment.url || attachment.downloadUrl || attachment.publicUrl || attachment.storageRef);
      const storagePath = typeof attachment.storagePath === 'string'
        ? attachment.storagePath
        : typeof attachment.storageRef === 'string' && !url
          ? attachment.storageRef
          : undefined;
      const type: ConversationAttachment['type'] = declaredType === 'image' || mimeType.startsWith('image/')
        ? 'image'
        : declaredType === 'audio' || mimeType.startsWith('audio/')
          ? 'audio'
          : declaredType === 'video' || mimeType.startsWith('video/')
            ? 'video'
          : declaredType === 'pdf' || mimeType === 'application/pdf'
            ? 'pdf'
            : 'generic';
      return {
        ...attachment,
        id: String(attachment.id || `attachment-${index}-${attachment.name || attachment.fileName || 'file'}`),
        name: String(attachment.name || attachment.fileName || `arquivo-${index + 1}`),
        type,
        mimeType,
        url,
        storagePath,
        sizeBytes: Number(attachment.sizeBytes || attachment.size || 0) || undefined,
        createdAt: conversationDate(attachment.createdAt) || new Date(),
        contextId: String(attachment.contextId || contextId || ''),
      };
    })
    .filter(attachment => Boolean(attachment.url || attachment.storagePath))
    .filter(attachment => {
      const identity = attachment.id || attachment.url || attachment.storagePath || attachment.name;
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
};

