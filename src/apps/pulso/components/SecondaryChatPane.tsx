'use client';
import {historicalConversationUser} from '../lib/conversationActor';
import {memberReadConstraints} from '../services/memberQuery';
import {visibleConversationInput} from '../lib/visibleConversationInput';
import {VISIBLE_RESPONSE_STATUSES,closedQuestionRequest,conversationDate,runtimeBoilerplate} from '../lib/chatRequestPresentation';
import React from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../../shared/lib/firebase/client';
import { firestorePaths } from '../services/firestorePaths';
import { ArrowDown, X } from 'lucide-react';
import type { PulsoContextNode } from '../types/pulso.types';
import type { Message as PaneMessage } from '../pages/LivePage';
import { toRenderableConversationText } from '../lib/conversationText';
import { normalizeConversationAttachments, selectConversationAttachmentValue } from '../lib/conversationAttachments';
import { responseDeliveryDate, sortConversationMessages } from '../lib/conversationTimeline';
import { useConversationReadingAnchor } from '../hooks/useConversationReadingAnchor';
import { getAssistantResponseText, resolveAssistantIdentity } from '../lib/assistantIdentity';
import { buildProgressTimeline } from '../lib/progressTimeline';

interface SecondaryChatPaneProps {
  contextNode: PulsoContextNode;
  areaIcon: React.ReactNode;
  onClose: () => void;
  isFocused: boolean;
  onFocus: (focusComposer?: boolean) => void;
  renderMessage: (message: PaneMessage, groups: ReturnType<typeof buildProgressTimeline<PaneMessage>>['groups']) => React.ReactNode;
  lastReadAt?: string | null;
  entryKey?: string;
  active?: boolean;
}

export const SecondaryChatPane: React.FC<SecondaryChatPaneProps> = ({
  contextNode,
  areaIcon,
  onClose,
  isFocused,
  onFocus,
  renderMessage,
  lastReadAt,
  entryKey,
  active = true,
}) => {
  const [messages, setMessages] = React.useState<PaneMessage[]>([]);
  const [isPending, setIsPending] = React.useState(false);
  const contextAssistant = resolveAssistantIdentity(
    contextNode as unknown as Record<string, unknown>,
    contextNode.openclawSessionKey,
  );
  const {
    scrollRef,
    showReturnToLatest,
    scrollToLatest,
    handleScroll,
  } = useConversationReadingAnchor({
    contextId: contextNode.contextId,
    lastReadAt,
    messages,
    preferLatestOnEntry: true,
    entryKey,
    active,
  });

  React.useEffect(() => {
    if (!db) return;
    const q = query(
      collection(db, firestorePaths.requests()),
      ...memberReadConstraints(),
      where('requestType', 'in', ['conversation_command', 'active_message', 'local_interaction', 'progress_update']),
      where('contextId', '==', contextNode.contextId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: PaneMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.archived === true || closedQuestionRequest(data) || runtimeBoilerplate(data)) return;
        const timestamp = conversationDate(data.requestedAt) || conversationDate(data.createdAt) || new Date(0);
        if (data.requestType !== 'active_message' && data.requestType !== 'progress_update' && (data.displayInput || data.input || data.rawInput || data.attachments?.length)) {
          items.push({
            id: `user-${docSnap.id}`,
            sender: 'user',
            ...historicalConversationUser(data),
            text: visibleConversationInput(data),
            timestamp,
            contextId: contextNode.contextId,
            originMode: data.originMode || data.mode,
            replyTo: data.replyTo,
            attachments: normalizeConversationAttachments(data.attachments),
          });
        }
        if (data.requestType === 'progress_update' && (data.text || data.message)) {
          const assistantIdentity = resolveAssistantIdentity(data, contextNode.openclawSessionKey);
          items.push({
            id: `lotus-progress-${docSnap.id}`,
            sender: 'lotus',
            assistantName: assistantIdentity.name,
            agentId: assistantIdentity.agentId,
            text: toRenderableConversationText(data.text || data.message),
            contextId: contextNode.contextId,
            timestamp,
            isProgressUpdate: true,
            phase: data.meta?.phase || null,
            originRequestId: data.meta?.originRequestId || null,
          });
        }
        const responseText = toRenderableConversationText(getAssistantResponseText(data));
        const accepted = VISIBLE_RESPONSE_STATUSES.includes(data.status || '');
        const assistantIdentity = resolveAssistantIdentity(data, contextNode.openclawSessionKey);
        const responseAttachments = normalizeConversationAttachments(selectConversationAttachmentValue(data),contextNode.contextId);
        if (accepted && (responseText?.trim() || responseAttachments.length > 0)) {
          const responseTimestamp = responseDeliveryDate(data, timestamp);
          items.push({
            id: `lotus-${docSnap.id}`,
            sender: 'lotus',
            assistantName: assistantIdentity.name,
            agentId: assistantIdentity.agentId,
            text: responseText,
            timestamp: responseTimestamp,
            requestId: docSnap.id,
            originRequestId: data.originRequestId || data.meta?.originRequestId || data.openclawResult?.meta?.originRequestId || null,
            openclawResult: data.openclawResult,
            contextId: contextNode.contextId,
            originMode: data.originMode || data.mode,
            interpretation: data.interpretation,
            handoffStatus: data.status,
            originalCommand: data.summary || data.title,
            createdEntityRef: data.createdEntityRef,
            executionError: data.executionError,
            attachments: responseAttachments,
          });
        }
      });
      sortConversationMessages(items);
      setMessages(items);

      const latestRequest = [...snapshot.docs]
        .map((docSnap) => docSnap.data())
        .filter((data) => !data.archived && data.requestType !== 'progress_update' && !closedQuestionRequest(data) && !runtimeBoilerplate(data))
        .sort((a, b) => {
          const aTime = a.requestedAt?.toMillis?.() || a.clientCreatedAtMs || 0;
          const bTime = b.requestedAt?.toMillis?.() || b.clientCreatedAtMs || 0;
          return bTime - aTime;
        })[0];
      setIsPending(Boolean(latestRequest && ![...VISIBLE_RESPONSE_STATUSES, 'error', 'timeout', 'failed'].includes(latestRequest.status || '')));
    });
    return () => unsubscribe();
  }, [contextNode.contextId, contextNode.openclawSessionKey]);

  const { groups: progressGroups, timeline } = React.useMemo(
    () => buildProgressTimeline(messages),
    [messages],
  );

  const renderedMessages = React.useMemo(() => timeline.map(msg => renderMessage(msg, progressGroups)), [timeline, progressGroups, renderMessage]);

  return (
    <div
      className={`pulso-split-pane relative h-full w-full overflow-hidden transition-opacity duration-300 ${isFocused ? 'pulso-split-pane-active opacity-100' : 'opacity-80'}`}
      data-context-id={contextNode.contextId}
      data-focused={isFocused ? 'true' : 'false'}
      onPointerDown={(event) => {
        // O compositor é único. Marca o destino antes de qualquer clique
        // interno para que o próximo caractere nunca fique associado ao painel
        // que estava focado antes.
        if (event.button !== 0) return;
        const target = event.target as HTMLElement;
        onFocus(!window.getSelection()?.toString() && !target.closest('[data-message-id], [data-message-content], [data-message-action], button, a, pre'));
      }}
    >
      <div className="absolute top-0 left-0 right-0 h-10 z-20 flex items-center justify-between px-6 pointer-events-none animate-fade-in">
        <span className="flex items-center gap-2 min-w-0">
          <span className={`text-sm font-mono shrink-0 transition-colors ${isFocused ? 'text-white/85' : 'text-[#fbf9f5]/40'}`}>
            {areaIcon}
          </span>
          <span className={`text-[9px] tracking-[0.2em] uppercase font-sans truncate transition-colors ${isFocused ? 'text-white/85' : 'text-[#fbf9f5]/40'}`}>
            {contextNode.label} · {contextAssistant.name}
          </span>
        </span>
        <button
          type="button"
          data-split-close={contextNode.contextId}
          aria-label={`fechar conversa ${contextNode.label}`}
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="text-[#fbf9f5]/30 hover:text-white transition-colors bg-transparent border-none cursor-pointer outline-none min-w-8 min-h-8 flex items-center justify-center shrink-0 pointer-events-auto"
          title="Fechar painel"
        >
          <X size={12} strokeWidth={1.5} />
        </button>
      </div>

      <div ref={scrollRef} onScroll={handleScroll} className="absolute inset-0 min-w-0 max-w-full overflow-x-hidden overflow-y-auto no-scrollbar chat-fade-mask px-4 md:px-6 py-6 pt-12 space-y-8">
        {renderedMessages}
        {isPending && (
          <div className="flex justify-start w-full animate-pulse select-none text-left">
            <div className="space-y-1">
              <span className="block text-[9px] tracking-widest text-[#fbf9f5] font-bold">{contextAssistant.name}</span>
              <span className="text-xs font-light text-[#fbf9f5]/40">pensando...</span>
            </div>
          </div>
        )}
      </div>
      {showReturnToLatest && (
        <button
          type="button"
          data-message-action
          onClick={(event) => { event.stopPropagation(); scrollToLatest(true); }}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 p-2 bg-[#fbf9f5]/15 hover:bg-[#fbf9f5]/25 border border-[#fbf9f5]/20 backdrop-blur-md rounded-full text-white/80 hover:text-white transition-all duration-300 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 animate-fade-in"
          title="Voltar para a mensagem mais recente"
          aria-label="Voltar para a mensagem mais recente"
        >
          <ArrowDown size={14} />
        </button>
      )}
    </div>
  );
};

export default SecondaryChatPane;
