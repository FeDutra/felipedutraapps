import { conversationDate } from './chatRequestPresentation';

type TimelineMessage = {
  id: string;
  sender: string;
  timestamp: Date;
  isProgressUpdate?: boolean;
};

type TimelineRequest = {
  responseDeliveredAt?: unknown;
  openclawProcessedAt?: unknown;
  processedAt?: unknown;
  updatedAt?: unknown;
  openclawResult?: { responseDeliveredAt?: unknown; processedAt?: unknown };
};

export const responseDeliveryDate = (request: TimelineRequest, fallback: Date) =>
  conversationDate(
    request.openclawResult?.responseDeliveredAt
      || request.responseDeliveredAt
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
