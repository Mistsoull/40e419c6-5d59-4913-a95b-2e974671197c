export interface ChatMessage {
  id: string;
  sender: 'self' | 'remote';
  text: string;
  sentAt: number;
}

export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_CHAT_HISTORY = 200;

export function sanitizeChatText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
}

export function appendChatMessage(
  history: ChatMessage[],
  incoming: ChatMessage,
  maxItems: number = MAX_CHAT_HISTORY,
): ChatMessage[] {
  if (history.some((m) => m.id === incoming.id)) {
    return history;
  }
  const next = [...history, incoming];
  if (next.length > maxItems) {
    return next.slice(next.length - maxItems);
  }
  return next;
}

export function formatMessageTime(ts: number, locale: string = 'tr-TR'): string {
  try {
    return new Date(ts).toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
