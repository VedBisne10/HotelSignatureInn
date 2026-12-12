import { DepartmentCode, RequestPriority } from '../../constants';

export type AiIntent =
  | 'info_query'
  | 'order_confirmation_pending'
  | 'service_request'
  | 'unclear_or_escalation';

export interface ConversationHistoryTurn {
  sender: 'guest' | 'ai' | 'system';
  text: string;
}

export interface GuestTurnContext {
  hotelName: string;
  roomNumber: string;
  guestFirstName: string;
  guestLastName: string;
  preferredLanguage?: string;
  knowledgeContext: string;
  recentMessages: ConversationHistoryTurn[];
  guestMessage: string;
}

export interface RawAiDecision {
  replyToGuest: string;
  detectedLanguage: string;
  intent: AiIntent;
  confidence: number;
  department: DepartmentCode | null;
  priority: RequestPriority;
  formattedRequest: string | null;
}

export interface ResolvedRoutingDecision {
  shouldCreateTicket: boolean;
  department: DepartmentCode | null;
  isFallbackToReception: boolean;
  priority: RequestPriority;
  formattedRequest: string | null;
}

export interface ProcessedGuestTurnResult {
  replyToGuest: string;
  detectedLanguage: string;
  intent: AiIntent;
  confidence: number;
  routing: ResolvedRoutingDecision;
}

export interface CompletionMessageParams {
  hotelName: string;
  roomNumber: string;
  guestName: string;
  summaryText: string;
  department: DepartmentCode;
  targetLanguage: string;
}
