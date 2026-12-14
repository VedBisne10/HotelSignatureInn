import { DEFAULT_DEPARTMENTS, DEPARTMENTS, DepartmentCode } from '../../constants';
import { GuestTurnContext, RawAiDecision, ResolvedRoutingDecision } from './ai.types';

export const ROUTING_CONFIDENCE_THRESHOLD = 0.65;

const ensureRoomAndGuestContext = (
  summary: string | null,
  ctx: GuestTurnContext,
  department: DepartmentCode
): string => {
  const isDiningOrder =
    Boolean(summary && /^order generated:/i.test(summary.trim())) ||
    department === DEPARTMENTS.RESTAURANT;
  const prefix = isDiningOrder ? 'Order generated' : 'Request generated';
  const baseText = summary && summary.trim().length > 0 ? summary.trim() : ctx.guestMessage.trim();

  const hasRoomRef = baseText.toLowerCase().includes(ctx.roomNumber.toLowerCase());
  if (hasRoomRef) {
    return baseText;
  }

  return `${prefix}: ${baseText} for Room No: ${ctx.roomNumber} / Mr./Ms. ${ctx.guestLastName}`;
};

/**
 * Resolves the LLM's chosen department against the hotel's active dynamic departments
 * (either by exact `code` or by matching `name`), falling back to `reception` whenever
 * confidence is low or the request is marked unclear/escalated.
 */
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

  const activeDepartments =
    ctx.availableDepartments && ctx.availableDepartments.length > 0
      ? ctx.availableDepartments
      : DEFAULT_DEPARTMENTS;

  let matchedDeptCode: string | null = null;
  if (decision.department) {
    const candidate = decision.department.trim().toLowerCase();
    const byCode = activeDepartments.find((d) => d.code.toLowerCase() === candidate);
    if (byCode) {
      matchedDeptCode = byCode.code;
    } else {
      const byName = activeDepartments.find((d) => d.name.trim().toLowerCase() === candidate);
      if (byName) {
        matchedDeptCode = byName.code;
      }
    }
  }

  const isLowConfidenceOrUnclear =
    decision.intent === 'unclear_or_escalation' ||
    decision.confidence < ROUTING_CONFIDENCE_THRESHOLD ||
    !matchedDeptCode;

  const targetDepartment: DepartmentCode = isLowConfidenceOrUnclear
    ? DEPARTMENTS.RECEPTION
    : (matchedDeptCode as DepartmentCode);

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
