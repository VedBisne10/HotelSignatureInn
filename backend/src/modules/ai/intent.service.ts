import { DEPARTMENTS, DepartmentCode, REQUEST_PRIORITY } from '../../constants';
import { GuestTurnContext, RawAiDecision } from './ai.types';
import { rawAiDecisionSchema } from './ai.validation';

export const extractJsonObjectString = (rawOutput: string): string => {
  const trimmed = rawOutput.trim();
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
    department: (validated.department as DepartmentCode | null) || null,
    priority: validated.priority,
    formattedRequest: validated.formattedRequest ?? null,
  };
};

/**
 * Safe Reception fallback used ONLY when the OpenAI API is unreachable, unconfigured,
 * or out of credits. Contains zero hardcoded item/category rules—simply ensures no
 * guest request is ever lost by escalating directly to Reception.
 */
export const buildSafeReceptionFallbackDecision = (ctx: GuestTurnContext): RawAiDecision => {
  const guestLabel = `Mr./Ms. ${ctx.guestLastName}`;

  return {
    replyToGuest: `I have forwarded your message directly to our Reception desk so a team member can assist Room ${ctx.roomNumber} shortly.`,
    detectedLanguage: ctx.preferredLanguage || 'en',
    intent: 'unclear_or_escalation',
    confidence: 0.3,
    department: DEPARTMENTS.RECEPTION,
    priority: REQUEST_PRIORITY.NORMAL,
    formattedRequest: `Escalated inquiry/request: ${ctx.guestMessage.trim()} for Room No: ${ctx.roomNumber} / ${guestLabel}`,
  };
};
