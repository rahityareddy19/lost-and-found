/** Message as returned by `GET/POST /api/messages`. */
export interface ChatMessage {
  id: string;
  senderId: string | null;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

/** Privacy-safe conversation summary (no email/phone is ever included). */
export interface ConversationItem {
  id: string;
  subject: string;
  isBlocked: boolean;
  blockReason: string | null;
  matchId: string | null;
  matchStatus: string | null;
  otherParticipant: {
    id: string;
    name: string;
    role: string;
  };
  lastMessage: ChatMessage | null;
  messages: ChatMessage[];
}

export interface MessagesResponse {
  conversations?: ConversationItem[];
  activeConversationId?: string | null;
}

export interface SendMessageResponse {
  message: ChatMessage;
  conversationId?: string;
  /** Trust & Safety reminder when the message looked like it shared PII. */
  warning?: string | null;
}

/** Mirrors `messageSchema` in src/lib/validation.ts. */
export const MESSAGE_MAX_LENGTH = 1200;

export const SUGGESTED_MESSAGES = [
  "Can we meet at the Main Campus Security Desk?",
  "I verified the item details—what time works for handover?",
  "Could you drop it at the Student Union Info Desk?",
] as const;
