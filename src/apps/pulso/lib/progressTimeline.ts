export interface ProgressTimelineMessage {
  id: string;
  sender: string;
  isProgressUpdate?: boolean;
  phase?: string | null;
  text?: string;
  requestId?: string;
  originRequestId?: string | null;
}

export function isVisibleProgress(message: {phase?: string | null; text?: string}) {
  const text = (message.text || '').trim();
  // Lifecycle is an indicator, never a narrative. Hide old records as well.
  return ['commentary', 'error', 'timeout', 'interrupted', 'blocked', 'awaiting_user'].includes(message.phase || '')
    && Boolean(text) && !/^sinal de vida\s*:/i.test(text)
    && !/^(?:model|thinking|writing|start|end|finishing)$/i.test(text);
}

// One linear pass per snapshot, never a history scan for each rendered row.
// During work the group stays where it started. After delivery it follows
// its own answer, not whichever message happens to be last in the pane.
export function buildProgressTimeline<T extends ProgressTimelineMessage>(messages: T[]) {
  messages = messages.filter(message => !message.isProgressUpdate || isVisibleProgress(message));
  const answers = new Map<string, string>();
  for (const message of messages) {
    if (message.isProgressUpdate || message.sender !== 'lotus') continue;
    for (const key of [message.requestId, message.originRequestId]) {
      if (key) answers.set(key, message.id);
    }
  }
  const groups = new Map<string, {
    firstId: string; updates: T[]; hasFinalResponse: boolean; hasInterruptedState: boolean;
  }>();
  for (const message of messages) {
    if (!message.isProgressUpdate) continue;
    const key = message.originRequestId || message.id;
    const group = groups.get(key);
    const interrupted = ['error', 'timeout', 'interrupted'].includes(message.phase || '');
    if (group) {
      group.updates.push(message);
      group.hasInterruptedState ||= interrupted;
    } else {
      groups.set(key, { firstId: message.id, updates: [message], hasFinalResponse: answers.has(key), hasInterruptedState: interrupted });
    }
  }
  const afterAnswer = new Map<string, T[]>();
  for (const [key, group] of groups) {
    const answerId = answers.get(key);
    if (!answerId) continue;
    const deferred = afterAnswer.get(answerId) || [];
    deferred.push(group.updates[0]);
    afterAnswer.set(answerId, deferred);
  }
  const timeline: T[] = [];
  for (const message of messages) {
    if (message.isProgressUpdate) {
      const key = message.originRequestId || message.id;
      if (answers.has(key) || groups.get(key)?.firstId !== message.id) continue;
    }
    timeline.push(message);
    timeline.push(...(afterAnswer.get(message.id) || []));
  }
  return { groups, timeline };
}
