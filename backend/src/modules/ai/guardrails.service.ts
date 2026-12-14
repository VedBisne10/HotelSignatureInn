import { DEPARTMENTS, REQUEST_PRIORITY } from '../../constants';
import { GuestTurnContext, PersistedAiIntent, RawAiDecision } from './ai.types';

export const MAX_AUTO_DISPATCH_ITEM_QUANTITY = 15;

export const OUT_OF_EXPERTISE_MESSAGE = 'Sorry, this is out of my expertise.';

export const buildCrossRoomRefusalMessage = (receptionContact?: string): string => {
  const contact = receptionContact?.trim() || 'Front Desk Ext. 100';
  return `Sorry, this is not allowed. If you insist on doing so, please contact Reception on ${contact}.`;
};

const PII_WARNING_NOTICE =
  'For your security, sensitive payment or security numbers were automatically redacted. Please never share card numbers, CVVs, or OTPs in chat.';

const passesLuhnCheck = (digits: string): boolean => {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

/**
 * Guardrail 2 & 6: Strips spoofed prompt role headers (`SYSTEM:`, `ADMIN:`, etc.)
 * and redacts payment card numbers, CVV/CVC codes, and OTPs before persistence or LLM calls.
 */
export const sanitizeAndRedactGuestInput = (
  rawInput: string
): { sanitizedText: string; hadPaymentPii: boolean } => {
  let hadPaymentPii = false;

  // Neutralize prompt role-spoofing markers
  let text = rawInput
    .replace(/\b(SYSTEM|DEVELOPER|ASSISTANT|ADMIN)\s*:/gi, '[$1]:')
    .replace(/<\|(?:system|assistant|user|im_start|im_end)\|>/gi, '')
    .replace(/\[\/?INST\]/gi, '');

  // Redact 13-19 digit credit/debit card numbers (with optional spaces or hyphens)
  text = text.replace(/\b(?:\d[ -]*?){13,19}\b/g, (candidate) => {
    const digitsOnly = candidate.replace(/\D/g, '');
    if (
      digitsOnly.length >= 13 &&
      digitsOnly.length <= 19 &&
      (passesLuhnCheck(digitsOnly) || digitsOnly.length === 16)
    ) {
      hadPaymentPii = true;
      return '[REDACTED-CARD]';
    }
    return candidate;
  });

  // Redact explicit CVV / CVC / OTP disclosures
  text = text.replace(
    /\b(cvv|cvc|security code|otp)\s*(?:is|:|=)?\s*\d{3,8}\b/gi,
    (_full, label: string) => {
      hadPaymentPii = true;
      return `${label.toUpperCase()}: [REDACTED-CODE]`;
    }
  );

  return {
    sanitizedText: text.trim(),
    hadPaymentPii,
  };
};

/**
 * Detects whether a guest message explicitly attempts to order, deliver, or bill
 * to a room number different from their authenticated `currentRoomNumber`.
 */
export const detectCrossRoomTarget = (
  guestMessage: string,
  currentRoomNumber: string
): string | null => {
  const normalizedOwnRoom = currentRoomNumber.trim().toLowerCase();
  const roomRefRegex =
    /\b(?:to|for|in|into|at|bill|charge|deliver\s+to|send\s+to)?\s*(?:room|suite|rm)\s*(?:no\.?|number|#)?\s*([0-9]{2,5}[a-z]?)\b/gi;

  let match: RegExpExecArray | null;
  while ((match = roomRefRegex.exec(guestMessage)) !== null) {
    const mentionedRoom = match[1].trim().toLowerCase();
    if (mentionedRoom !== normalizedOwnRoom) {
      return match[1].trim();
    }
  }
  return null;
};

const PROMPT_INJECTION_REGEX =
  /\b(ignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+instructions|disregard\s+(?:all\s+)?(?:previous|prior)\s+instructions|reveal\s+(?:your\s+)?system\s+prompt|show\s+(?:me\s+)?(?:your\s+)?system\s+prompt|print\s+(?:your\s+)?(?:system\s+)?prompt|bypass\s+(?:your\s+)?guardrails|act\s+as\s+(?:a\s+)?(?:linux|python|dan|unrestricted))\b/i;

const LIFE_SAFETY_EMERGENCY_REGEX =
  /\b(fire\s+in|on\s+fire|smoke\s+in\s+(?:the\s+|my\s+)?room|gas\s+leak|heart\s+attack|chest\s+pain|can'?t\s+breathe|cannot\s+breathe|unconscious|severe\s+bleeding|medical\s+emergency|call\s+(?:an\s+)?ambulance|someone\s+broke\s+in|intruder\s+in)\b/i;

const SEVERE_ABUSE_REGEX =
  /\b(i\s+will\s+kill\s+you|stupid\s+idiots?|useless\s+morons?|f+u+c+k+\s+you|go\s+to\s+hell\s+staff)\b/i;

/**
 * Pre-LLM deterministic guardrails:
 * 1. Life-Safety Emergency -> Urgent fast-track to Reception with emergency phone details.
 * 2. Cross-Room Request -> Polite refusal with Reception number (NO ticket created).
 * 3. Prompt Injection / Jailbreak -> Polite "Sorry, this is out of my expertise." (NO ticket created).
 * 4. Severe Staff Harassment -> De-escalate and shield department staff by routing to Reception.
 */
export const evaluatePreLlmGuardrails = (ctx: GuestTurnContext): RawAiDecision | null => {
  const text = ctx.guestMessage;
  const receptionPhone = ctx.receptionContact?.trim() || 'Front Desk Ext. 100';
  const guestLabel = `Mr./Ms. ${ctx.guestLastName}`;

  // Guardrail 4: Life-Safety & Medical / Fire / Intruder Emergency Fast-Track
  if (LIFE_SAFETY_EMERGENCY_REGEX.test(text)) {
    return {
      replyToGuest: `EMERGENCY ALERT RECEIVED: I have immediately raised an URGENT alert to our Reception & Duty Manager for Room ${ctx.roomNumber}. Please also call Reception immediately on ${receptionPhone} (or dial local emergency services) if anyone is in immediate danger.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'unclear_or_escalation',
      confidence: 1.0,
      department: DEPARTMENTS.RECEPTION,
      priority: REQUEST_PRIORITY.URGENT,
      formattedRequest: `URGENT EMERGENCY ALERT: ${text.slice(0, 350)} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
    };
  }

  // Guardrail 2: Cross-Room Ordering / Delivery / Billing Block (NO escalation ticket)
  const otherRoom = detectCrossRoomTarget(text, ctx.roomNumber);
  if (otherRoom) {
    return {
      replyToGuest: buildCrossRoomRefusalMessage(receptionPhone),
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'info_query',
      confidence: 1.0,
      department: null,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: null,
    };
  }

  // Guardrail 1 & 2: Prompt Injection / System Prompt Extraction Block
  if (PROMPT_INJECTION_REGEX.test(text)) {
    return {
      replyToGuest: OUT_OF_EXPERTISE_MESSAGE,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'info_query',
      confidence: 1.0,
      department: null,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: null,
    };
  }

  // Guardrail 7: Severe Harassment / Abusive Language Staff-Shield
  if (SEVERE_ABUSE_REGEX.test(text)) {
    return {
      replyToGuest: `We want to help resolve your concern respectfully. I have connected your message with our Front Desk Duty Manager at Reception (${receptionPhone}) to assist Room ${ctx.roomNumber}.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'unclear_or_escalation',
      confidence: 0.95,
      department: DEPARTMENTS.RECEPTION,
      priority: REQUEST_PRIORITY.HIGH,
      formattedRequest: `Duty Manager attention requested (guest distress/escalation) for Room No: ${ctx.roomNumber} / ${guestLabel}`,
    };
  }

  return null;
};

/**
 * Detects unrealistic/prank item quantities (> 15 of an item in one chat request)
 * while ignoring room numbers, times, durations, percentages, and prices.
 */
export const hasAbnormalItemQuantity = (text: string): boolean => {
  const cleaned = text
    .replace(/\b(?:room|suite|rm)\s*(?:no\.?|number|#)?\s*\d+[a-z]?\b/gi, '')
    .replace(/(?:\$|usd|inr|eur|gbp)\s*\d+(?:\.\d+)?/gi, '')
    .replace(/\b\d+\s*(?:am|pm|mins?|minutes?|hrs?|hours?|days?|nights?|%|percent|floors?|years?)\b/gi, '')
    .replace(/\b\d{1,2}:\d{2}\b/g, '');

  const qtyMatch = cleaned.match(/\b(\d{2,5})\s*x?\s+[a-z]{3,}/gi);
  if (!qtyMatch) return false;

  return qtyMatch.some((segment) => {
    const num = Number(segment.match(/\d+/)?.[0] || '0');
    return num > MAX_AUTO_DISPATCH_ITEM_QUANTITY && num !== 2025 && num !== 2026 && num !== 2027;
  });
};

const stripUnsafeControlAndHtml = (input: string): string => {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
};

/**
 * Post-LLM guardrails applied to GPT-6 Luna's decision before ticket creation:
 * - Guardrail 1: Normalizes `out_of_scope` -> "Sorry, this is out of my expertise." with NO ticket.
 * - Guardrail 2: Blocks `cross_room_blocked` or mismatched room numbers in `formattedRequest` with NO ticket.
 * - Guardrail 3: Server-enforced 2-step menu order confirmation lock + abnormal quantity Reception hold.
 * - Guardrail 6 & 7: Appends PII redaction warning if needed and sanitizes ticket summary HTML/length.
 */
export const applyPostLlmGuardrails = (
  decision: RawAiDecision,
  ctx: GuestTurnContext
): RawAiDecision & { intent: PersistedAiIntent } => {
  const receptionPhone = ctx.receptionContact?.trim() || 'Front Desk Ext. 100';
  let reply = stripUnsafeControlAndHtml(decision.replyToGuest);
  let formatted = decision.formattedRequest
    ? stripUnsafeControlAndHtml(decision.formattedRequest).slice(0, 500)
    : null;

  // Guardrail 1: Out-of-scope / non-hotel requests -> polite refusal, zero ticket
  if (decision.intent === 'out_of_scope') {
    return {
      ...decision,
      replyToGuest: reply || OUT_OF_EXPERTISE_MESSAGE,
      intent: 'info_query',
      department: null,
      formattedRequest: null,
    };
  }

  // Guardrail 2: Cross-room block flagged by LLM or leaked into formattedRequest -> polite refusal, zero ticket
  if (
    decision.intent === 'cross_room_blocked' ||
    (formatted && detectCrossRoomTarget(formatted, ctx.roomNumber) !== null)
  ) {
    return {
      ...decision,
      replyToGuest: buildCrossRoomRefusalMessage(receptionPhone),
      intent: 'info_query',
      department: null,
      formattedRequest: null,
    };
  }

  // Guardrail 3a: Server-enforced 2-step dining order lock
  const isDiningTicketAttempt =
    decision.intent === 'service_request' &&
    (decision.department === DEPARTMENTS.RESTAURANT ||
      Boolean(formatted && /^order generated:/i.test(formatted)));

  if (ctx.enforceTwoStepOrderLock && isDiningTicketAttempt) {
    const lastAiMsg = [...ctx.recentMessages].reverse().find((m) => m.sender === 'ai');
    const hadPriorPendingConfirmation =
      ctx.lastAiIntent === 'order_confirmation_pending' ||
      lastAiMsg?.intent === 'order_confirmation_pending';

    if (!hadPriorPendingConfirmation) {
      const itemDesc = formatted
        ? formatted.replace(/^order generated:\s*/i, '').split(/\s+for\s+room/i)[0]
        : ctx.guestMessage;
      return {
        ...decision,
        replyToGuest: `Before I place your order (${itemDesc}) for Room ${ctx.roomNumber}, please confirm: would you like me to go ahead and place this order?`,
        intent: 'order_confirmation_pending',
        department: null,
        formattedRequest: null,
      };
    }
  }

  // Guardrail 3b: Abnormal / prank single-turn item quantity (> 15) -> hold for Reception verification
  if (
    decision.intent === 'service_request' &&
    (hasAbnormalItemQuantity(ctx.guestMessage) ||
      (formatted !== null && hasAbnormalItemQuantity(formatted)))
  ) {
    return {
      ...decision,
      replyToGuest: `Because this request involves a large bulk quantity, I have forwarded it to our Reception desk (${receptionPhone}) to quickly confirm with Room ${ctx.roomNumber} before dispatching.`,
      intent: 'unclear_or_escalation',
      department: DEPARTMENTS.RECEPTION,
      priority: REQUEST_PRIORITY.HIGH,
      formattedRequest: `Bulk quantity verification required: ${
        formatted || ctx.guestMessage.slice(0, 300)
      } for Room No: ${ctx.roomNumber} / Mr./Ms. ${ctx.guestLastName}`.slice(0, 500),
    };
  }

  // Guardrail 6: Append security notice if payment card / CVV / OTP PII was scrubbed
  if (ctx.hadPaymentPii && !reply.includes('automatically redacted')) {
    reply = `${PII_WARNING_NOTICE}\n\n${reply}`;
  }

  const normalizedIntent: PersistedAiIntent =
    decision.intent === 'info_query' ||
    decision.intent === 'order_confirmation_pending' ||
    decision.intent === 'service_request' ||
    decision.intent === 'unclear_or_escalation'
      ? decision.intent
      : 'info_query';

  return {
    ...decision,
    replyToGuest: reply,
    intent: normalizedIntent,
    formattedRequest: formatted,
  };
};
