import { DepartmentCode, RequestPriority } from '../../constants';
import { RoutingDepartmentOption } from '../departments/departments.service';

export type AiIntent =
  | 'info_query'
  | 'out_of_scope'
  | 'cross_room_blocked'
  | 'order_confirmation_pending'
  | 'service_request'
  | 'unclear_or_escalation';

export type PersistedAiIntent =
  | 'info_query'
  | 'order_confirmation_pending'
  | 'service_request'
  | 'unclear_or_escalation';

export interface ConversationHistoryTurn {
  sender: 'guest' | 'ai' | 'system';
  text: string;
  intent?: string;
}

export interface GuestTurnContext {
  hotelName: string;
  roomNumber: string;
  guestFirstName: string;
  guestLastName: string;
  preferredLanguage?: string;
  receptionContact?: string;
  knowledgeContext: string;
  availableDepartments?: RoutingDepartmentOption[];
  recentMessages: ConversationHistoryTurn[];
  lastAiIntent?: string;
  enforceTwoStepOrderLock?: boolean;
  hadPaymentPii?: boolean;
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
  intent: PersistedAiIntent;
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
