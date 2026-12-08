import { logger } from '../../utils/logger';
import {
  CompletionMessageParams,
  GuestTurnContext,
  ProcessedGuestTurnResult,
  RawAiDecision,
} from './ai.types';
import {
  buildRuleBasedFallbackDecision,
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
  let rawDecision: RawAiDecision;

  try {
    const systemPrompt = buildGuestConciergeSystemPrompt(ctx);
    const userPrompt = buildGuestConciergeUserPrompt(ctx);
    const jsonOutput = await callStructuredJsonCompletion(systemPrompt, userPrompt);
    rawDecision = parseAndValidateAiDecision(jsonOutput);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (reason !== 'OPENROUTER_UNCONFIGURED' && reason !== 'OPENAI_UNCONFIGURED') {
      logger.warn('OpenRouter GPT Luna structured completion failed; using deterministic safety fallback', {
        reason,
        roomNumber: ctx.roomNumber,
      });
    }
    rawDecision = buildRuleBasedFallbackDecision(ctx);
  }

  const routing = resolveDepartmentRouting(rawDecision, ctx);

  return {
    replyToGuest: rawDecision.replyToGuest,
    detectedLanguage: rawDecision.detectedLanguage,
    intent: rawDecision.intent,
    confidence: rawDecision.confidence,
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
    if (reason !== 'OPENROUTER_UNCONFIGURED' && reason !== 'OPENAI_UNCONFIGURED') {
      logger.warn('OpenRouter GPT Luna completion message generation failed; using localized template', {
        reason,
        roomNumber: params.roomNumber,
      });
    }
    return buildLocalizedFallbackCompletionMessage(params);
  }
};
