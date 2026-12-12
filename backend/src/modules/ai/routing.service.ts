import { DEPARTMENTS, DEPARTMENT_LIST, DepartmentCode } from '../../constants';
import { GuestTurnContext, RawAiDecision, ResolvedRoutingDecision } from './ai.types';

export const ROUTING_CONFIDENCE_THRESHOLD = 0.65;

const ensureRoomAndGuestContext = (
  summary: string | null,
  ctx: GuestTurnContext,
  department: DepartmentCode
): string => {
  const prefix = department === DEPARTMENTS.RESTAURANT ? 'Order generated' : 'Request generated';
  const baseText = summary && summary.trim().length > 0 ? summary.trim() : ctx.guestMessage.trim();

  // Ensure staff always see the room number and guest last name on the ticket
  const hasRoomRef = baseText.toLowerCase().includes(ctx.roomNumber.toLowerCase());
  if (hasRoomRef) {
    return baseText;
  }

  return `${prefix}: ${baseText} for Room No: ${ctx.roomNumber} / Mr./Ms. ${ctx.guestLastName}`;
};

export const resolveDepartmentRouting = (
  decision: RawAiDecision,
  ctx: GuestTurnContext
): ResolvedRoutingDecision => {
  if (
    decision.intent === 'info_query' ||
    decision.intent === 'order_confirmation_pending'
  ) {
    return {
      shouldCreateTicket: false,
      department: null,
      isFallbackToReception: false,
      priority: decision.priority,
      formattedRequest: null,
    };
  }

  const isValidDepartment =
    decision.department !== null && DEPARTMENT_LIST.includes(decision.department);

  const isLowConfidenceOrUnclear =
    decision.intent === 'unclear_or_escalation' ||
    decision.confidence < ROUTING_CONFIDENCE_THRESHOLD ||
    !isValidDepartment;

  const targetDepartment: DepartmentCode = isLowConfidenceOrUnclear
    ? DEPARTMENTS.RECEPTION
    : (decision.department as DepartmentCode);

  const isFallbackToReception =
    isLowConfidenceOrUnclear ||
    (decision.intent === 'unclear_or_escalation' && targetDepartment === DEPARTMENTS.RECEPTION);

  const formattedRequest = ensureRoomAndGuestContext(
    decision.formattedRequest,
    ctx,
    targetDepartment
  );

  return {
    shouldCreateTicket: true,
    department: targetDepartment,
    isFallbackToReception,
    priority: decision.priority,
    formattedRequest,
  };
};
