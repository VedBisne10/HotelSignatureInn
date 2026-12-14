import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { getActiveDepartmentsForRouting } from '../departments/departments.service';
import { getReceptionContactNumber } from '../hotels/hotels.service';
import {
  CompletionMessageParams,
  GuestTurnContext,
  ProcessedGuestTurnResult,
  RawAiDecision,
} from './ai.types';
import {
  applyPostLlmGuardrails,
  evaluatePreLlmGuardrails,
  sanitizeAndRedactGuestInput,
} from './guardrails.service';
import {
  buildSafeReceptionFallbackDecision,
  parseAndValidateAiDecision,
} from './intent.service';
import { callStructuredJsonCompletion, callTextCompletion } from './llm.service';
import {
  buildCompletionNotificationPrompts,
  buildGuestConciergeSystemPrompt,
  buildGuestConciergeUserPrompt,
} from './prompt.service';
import { resolveDepartmentRouting } from './routing.service';

const buildLocalizedFallbackCompletionMessage = (params: CompletionMessageParams): string => {
  const lang = params.targetLanguage.toLowerCase().slice(0, 2);
  switch (lang) {
    case 'es':
      return `¡Buenas noticias! Su solicitud para la habitación ${params.roomNumber} ha sido completada. Esperamos que esté satisfecho con el servicio. ¡Escríbanos si necesita algo más!`;
    case 'hi':
      return `शुभ समाचार! कमरा नंबर ${params.roomNumber} के लिए आपका अनुरोध पूरा कर दिया गया है। हमें आशा है कि आप हमारी सेवा से संतुष्ट हैं!`;
    case 'fr':
      return `Bonne nouvelle ! Votre demande pour la chambre ${params.roomNumber} est terminée. Nous espérons que vous êtes pleinement satisfait de notre service !`;
    case 'de':
      return `Gute Nachrichten! Ihre Anfrage für Zimmer ${params.roomNumber} wurde erledigt. Wir hoffen, Sie sind mit unserem Service zufrieden!`;
    case 'ar':
      return `أخبار سارة! تم إنجاز طلبكم للغرفة رقم ${params.roomNumber}. نأمل أن تكونوا راضين عن خدمتنا!`;
    default:
      return `Your request (${params.summaryText}) has been completed—we hope you are satisfied with it! Please feel free to text anytime if you need anything else in Room ${params.roomNumber}.`;
  }
};

export const processGuestChatTurn = async (
  ctx: GuestTurnContext
): Promise<ProcessedGuestTurnResult> => {
  // Guardrail 2 & 6: Sanitize role-spoofing markers & redact sensitive payment PII
  const { sanitizedText, hadPaymentPii } = sanitizeAndRedactGuestInput(ctx.guestMessage);

  const [availableDepartments, receptionContact] = await Promise.all([
    ctx.availableDepartments && ctx.availableDepartments.length > 0
      ? Promise.resolve(ctx.availableDepartments)
      : getActiveDepartmentsForRouting(),
    ctx.receptionContact
      ? Promise.resolve(ctx.receptionContact)
      : getReceptionContactNumber(),
  ]);

  const enrichedContext: GuestTurnContext = {
    ...ctx,
    guestMessage: sanitizedText,
    hadPaymentPii: Boolean(ctx.hadPaymentPii || hadPaymentPii),
    availableDepartments,
    receptionContact,
  };

  // Pre-LLM deterministic guardrails (Emergencies, Cross-Room Block, Prompt Injection, Severe Abuse)
  const preGuardrailDecision = evaluatePreLlmGuardrails(enrichedContext);
  let rawDecision: RawAiDecision;

  if (preGuardrailDecision) {
    rawDecision = preGuardrailDecision;
  } else {
    try {
      const systemPrompt = buildGuestConciergeSystemPrompt(enrichedContext);
      const userPrompt = buildGuestConciergeUserPrompt(enrichedContext);
      const jsonOutput = await callStructuredJsonCompletion(systemPrompt, userPrompt);
      rawDecision = parseAndValidateAiDecision(jsonOutput);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (reason === 'OPENAI_UNCONFIGURED') {
        if (!env.isTest) {
          logger.warn(
            'OPENAI_API_KEY is not configured; escalating guest message to Reception',
            { roomNumber: ctx.roomNumber }
          );
        }
      } else {
        logger.warn(
          'OpenAI GPT-6 Luna structured completion failed; escalating safely to Reception',
          {
            reason,
            roomNumber: ctx.roomNumber,
          }
        );
      }
      rawDecision = buildSafeReceptionFallbackDecision(enrichedContext);
    }
  }

  // Post-LLM guardrails (Out-of-Scope refusal, Cross-Room check, 2-Step Order Lock, Bulk Qty Hold, PII Warning, HTML Sanitization)
  const guardedDecision = applyPostLlmGuardrails(rawDecision, enrichedContext);
  const routing = resolveDepartmentRouting(guardedDecision, enrichedContext);

  return {
    replyToGuest: guardedDecision.replyToGuest,
    detectedLanguage: guardedDecision.detectedLanguage,
    intent: guardedDecision.intent,
    confidence: guardedDecision.confidence,
    routing,
  };
};

export const generateRequestCompletionMessage = async (
  params: CompletionMessageParams
): Promise<string> => {
  try {
    const { systemPrompt, userPrompt } = buildCompletionNotificationPrompts(params);
    return await callTextCompletion(systemPrompt, userPrompt);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (reason !== 'OPENAI_UNCONFIGURED') {
      logger.warn(
        'OpenAI GPT-6 Luna completion message generation failed; using localized template',
        {
          reason,
          roomNumber: params.roomNumber,
        }
      );
    }
    return buildLocalizedFallbackCompletionMessage(params);
  }
};
