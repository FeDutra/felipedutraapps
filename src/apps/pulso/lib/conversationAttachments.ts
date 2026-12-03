import { conversationDate } from './chatRequestPresentation';
export interface ConversationAttachment { id: string; name: string; type: 'image'|'audio'|'pdf'|'generic'; mimeType: string; url: string; sizeBytes?: number; createdAt: Date; contextId: string; }
export const normalizeConversationAttachments = (value: unknown, contextId?: string | null): ConversationAttachment[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((attachment): attachment is Record<string, unknown> => Boolean(
      attachment && typeof attachment === 'object' && typeof (attachment as Record<string, unknown>).url === 'string'
    ))
    .map((attachment, index) => {
      const mimeType = String(attachment.mimeType || attachment.mime || 'application/octet-stream');
      const declaredType = String(attachment.type || '').toLowerCase();
      const type: ConversationAttachment['type'] = declaredType === 'image' || mimeType.startsWith('image/')
        ? 'image'
        : declaredType === 'audio' || mimeType.startsWith('audio/')
          ? 'audio'
          : declaredType === 'pdf' || mimeType === 'application/pdf'
            ? 'pdf'
            : 'generic';
      return {
        ...attachment,
        id: String(attachment.id || `attachment-${index}-${attachment.name || attachment.fileName || 'file'}`),
        name: String(attachment.name || attachment.fileName || `arquivo-${index + 1}`),
        type,
        mimeType,
        url: String(attachment.url),
        sizeBytes: Number(attachment.sizeBytes || attachment.size || 0) || undefined,
        createdAt: conversationDate(attachment.createdAt) || new Date(),
        contextId: String(attachment.contextId || contextId || ''),
      };
    });
};

