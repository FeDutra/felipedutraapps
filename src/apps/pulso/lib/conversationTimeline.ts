import { conversationDate } from './chatRequestPresentation';

type TimelineMessage = {
  id: string;
  sender: string;
  timestamp: Date;
  isProgressUpdate?: boolean;
};

export const responseDeliveryDate = (request: Record<string, any>, fallback: Date) =>
  conversationDate(
    request.responseDeliveredAt
      || request.openclawProcessedAt
      || request.processedAt
      || request.openclawResult?.processedAt
      || request.updatedAt,
  ) || fallback;

const timelineRank = (message: TimelineMessage) =>
  message.sender === 'user' ? 0 : message.isProgressUpdate ? 1 : 2;

export const sortConversationMessages = <T extends TimelineMessage>(messages: T[]) =>
  messages.sort((left, right) =>
    left.timestamp.getTime() - right.timestamp.getTime()
      || timelineRank(left) - timelineRank(right)
      || left.id.localeCompare(right.id),
  );
