import { Message } from '../types';

// The system prompt and manual excerpts are added by the server (api/chat.ts),
// so the browser only keeps the user/assistant turns.
type ChatPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type ChatMessage = { role: 'user' | 'assistant'; content: string | ChatPart[] };

// Must match MAX_HISTORY_MESSAGES in api/chat.ts; older turns are not sent.
const MAX_HISTORY_MESSAGES = 10;

let conversationHistory: ChatMessage[] = [];

const toDataUrl = (image: string, mimeType = 'image/jpeg') =>
  image.startsWith('data:') ? image : `data:${mimeType};base64,${image}`;

const toChatMessage = (role: ChatMessage['role'], text: string, image?: string, mimeType?: string): ChatMessage =>
  image
    ? {
        role,
        content: [
          { type: 'text', text },
          { type: 'image_url', image_url: { url: toDataUrl(image, mimeType) } },
        ],
      }
    : { role, content: text };

// Rebuilds the local history from a stored chat (on load or when switching chats).
export const initializeChat = async (historyMessages: Message[] = []) => {
  conversationHistory = historyMessages
    .filter(m => !m.isError && m.id !== 'init-1')
    .map(m => toChatMessage(m.role === 'model' ? 'assistant' : 'user', m.text, m.imageUrl));
  return true;
};

// Only the newest photo is sent; older ones are replaced by a short note to save upload size and tokens.
const hasImage = (m: ChatMessage) => Array.isArray(m.content) && m.content.some(p => p.type === 'image_url');

const withoutOldImages = (messages: ChatMessage[]): ChatMessage[] => {
  const newestImage = messages.map(hasImage).lastIndexOf(true);
  return messages.map((m, i) =>
    i === newestImage || typeof m.content === 'string'
      ? m
      : {
          ...m,
          content: m.content.map(p =>
            p.type === 'image_url' ? { type: 'text' as const, text: '[Photo sent earlier in the conversation]' } : p
          ),
        }
  );
};

export const sendMessage = async (text: string, imageBase64?: string, mimeType?: string): Promise<string> => {
  const newMessage = toChatMessage('user', text, imageBase64, mimeType);
  const messagesPayload = withoutOldImages([...conversationHistory, newMessage].slice(-MAX_HISTORY_MESSAGES));

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messagesPayload }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Server Error: ${response.status}`);
  }

  const { reply } = await response.json();

  conversationHistory.push(newMessage, { role: 'assistant', content: reply });
  return reply;
};
