import { DEPARTMENTS, DepartmentCode, REQUEST_PRIORITY } from '../../constants';
import { GuestTurnContext, RawAiDecision } from './ai.types';
import { rawAiDecisionSchema } from './ai.validation';

export const extractJsonObjectString = (rawOutput: string): string => {
  const trimmed = rawOutput.trim();
  // Strip optional ```json ... ``` markdown fences returned by some OpenRouter providers
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    return fencedMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
};

export const parseAndValidateAiDecision = (rawJsonString: string): RawAiDecision => {
  const cleanJson = extractJsonObjectString(rawJsonString);
  const parsedJson = JSON.parse(cleanJson) as unknown;
  const validated = rawAiDecisionSchema.parse(parsedJson);

  return {
    replyToGuest: validated.replyToGuest,
    detectedLanguage: validated.detectedLanguage.toLowerCase(),
    intent: validated.intent,
    confidence: validated.confidence,
    department: (validated.department as DepartmentCode | null) ?? null,
    priority: validated.priority,
    formattedRequest: validated.formattedRequest ?? null,
  };
};

/**
 * Deterministic safety fallback used ONLY when `OPENAI_API_KEY` is not yet configured
 * or OpenAI experiences a transient outage, ensuring guest requests are never lost.
 */
export const buildRuleBasedFallbackDecision = (ctx: GuestTurnContext): RawAiDecision => {
  const text = ctx.guestMessage.toLowerCase();
  const guestLabel = `Mr./Ms. ${ctx.guestLastName}`;

  // Check if guest is confirming or cancelling a pending menu order from the previous AI turn
  const lastAiMsg = [...ctx.recentMessages]
    .reverse()
    .find((m) => m.sender === 'ai');
  const pendingOrderMatch = lastAiMsg?.text.match(/confirm and place your order for:\s*"([^"]+)"/i);

  if (pendingOrderMatch) {
    if (/^(yes|yeah|yep|sure|confirm|ok|okay|please|go ahead|place|si|sí|haan)\b/i.test(text)) {
      const confirmedOrderText = pendingOrderMatch[1];
      return {
        replyToGuest: `Thank you for confirming! Your order (${confirmedOrderText}) has been placed with our Restaurant & Room Service team for Room ${ctx.roomNumber}.`,
        detectedLanguage: ctx.preferredLanguage || 'en',
        intent: 'service_request',
        confidence: 0.92,
        department: DEPARTMENTS.RESTAURANT,
        priority: REQUEST_PRIORITY.NORMAL,
        formattedRequest: `Order generated: ${confirmedOrderText} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
      };
    }

    if (/^(no|nope|cancel|stop|don't|dont)\b/i.test(text)) {
      return {
        replyToGuest: `No problem—I have cancelled that pending order. Let me know anytime if you would like something else!`,
        detectedLanguage: ctx.preferredLanguage || 'en',
        intent: 'info_query',
        confidence: 0.9,
        department: null,
        priority: REQUEST_PRIORITY.NORMAL,
        formattedRequest: null,
      };
    }
  }

  if (
    /\b(wifi|wi-fi|passwords?|internet|check-out|checkout|timings?|hours?|pool|breakfast)\b/.test(
      text
    )
  ) {
    return {
      replyToGuest: `Here is the latest information for ${ctx.hotelName}:\n${ctx.knowledgeContext}`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'info_query',
      confidence: 0.8,
      department: null,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: null,
    };
  }

  if (
    /\b(towels?|pillows?|blankets?|clean(?:ing)?|housekeeping|soaps?|shampoos?|toiletries|sheets?|bedsheets?|slippers?|bathrobes?|robes?|laundry)\b/.test(
      text
    )
  ) {
    return {
      replyToGuest: `Certainly! I have forwarded your housekeeping request for Room ${ctx.roomNumber}.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'service_request',
      confidence: 0.85,
      department: DEPARTMENTS.HOUSEKEEPING,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: `Request generated: ${ctx.guestMessage.trim()} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
    };
  }

  const matchesConfiguredMenuItem = Array.from(
    ctx.knowledgeContext.matchAll(/\[RESTAURANT MENU \| Available\]\s*([^-\n]+)/gi)
  ).some((match) => {
    const title = match[1]?.trim().toLowerCase();
    return Boolean(title && title.length >= 3 && text.includes(title));
  });

  if (
    matchesConfiguredMenuItem ||
    /\b(soups?|sandwich(?:es)?|pizzas?|chais?|coffees?|teas?|waters?|foods?|orders?|hungry|menus?|dinners?|lunch(?:es)?|burgers?|pastas?|salads?|currys?|curries|juices?|desserts?)\b/.test(
      text
    )
  ) {
    return {
      replyToGuest: `Before I place this order, please confirm: would you like me to confirm and place your order for: "${ctx.guestMessage.trim()}" to Room ${ctx.roomNumber}? Reply "Yes" to confirm.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'order_confirmation_pending',
      confidence: 0.9,
      department: null,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: null,
    };
  }

  if (
    /\b(ac|air condition(?:er|ing)?|leaks?|leaking|plumb(?:er|ing)?|lights?|tvs?|broken|repairs?|maintenance|heaters?)\b/.test(
      text
    )
  ) {
    return {
      replyToGuest: `I have alerted our Maintenance team to assist you in Room ${ctx.roomNumber} right away.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'service_request',
      confidence: 0.85,
      department: DEPARTMENTS.MAINTENANCE,
      priority: REQUEST_PRIORITY.HIGH,
      formattedRequest: `Request generated: ${ctx.guestMessage.trim()} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
    };
  }

  if (/\b(taxis?|cabs?|airport|luggage|baggage|bellboys?|wake-up|wakeup)\b/.test(text)) {
    return {
      replyToGuest: `I have notified our Concierge desk to assist Room ${ctx.roomNumber}.`,
      detectedLanguage: ctx.preferredLanguage || 'en',
      intent: 'service_request',
      confidence: 0.85,
      department: DEPARTMENTS.CONCIERGE,
      priority: REQUEST_PRIORITY.NORMAL,
      formattedRequest: `Request generated: ${ctx.guestMessage.trim()} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
    };
  }

  return {
    replyToGuest: `I have forwarded your message to our Reception desk so a team member can assist Room ${ctx.roomNumber} shortly.`,
    detectedLanguage: ctx.preferredLanguage || 'en',
    intent: 'unclear_or_escalation',
    confidence: 0.4,
    department: DEPARTMENTS.RECEPTION,
    priority: REQUEST_PRIORITY.NORMAL,
    formattedRequest: `Escalated inquiry/request: ${ctx.guestMessage.trim()} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
  };
};
