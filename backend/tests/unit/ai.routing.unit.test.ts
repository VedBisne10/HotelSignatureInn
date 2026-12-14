import OpenAI from 'openai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env';
import { DEPARTMENTS, REQUEST_PRIORITY } from '../../src/constants';
import { generateRequestCompletionMessage } from '../../src/modules/ai/ai.service';
import { parseAndValidateAiDecision } from '../../src/modules/ai/intent.service';
import {
  callStructuredJsonCompletion,
  setLlmClientForTesting,
} from '../../src/modules/ai/llm.service';
import { buildGuestConciergeSystemPrompt } from '../../src/modules/ai/prompt.service';
import { resolveDepartmentRouting } from '../../src/modules/ai/routing.service';
import { resolveMobileAccessibleBaseUrl } from '../../src/utils/networkIp';

describe('Phase 6 Unit Tests — OpenAI GPT-6 Luna, Routing, Localization & Network URL', () => {
  afterEach(() => {
    setLlmClientForTesting(null);
    vi.restoreAllMocks();
  });

  const sampleContext = {
    hotelName: 'Hotel Signature Inn',
    roomNumber: '305',
    guestFirstName: 'Elena',
    guestLastName: 'Rostova',
    knowledgeContext: '[WIFI] SignatureInn_Guest_5G',
    recentMessages: [],
    guestMessage: 'Could I have hot coffee?',
  };

  it('defaults AI provider to official OpenAI API with gpt-6-luna model', () => {
    expect(env.aiProvider).toBe('openai');
    expect(env.aiBaseUrl).toBe('https://api.openai.com/v1');
    expect(env.aiModel).toBe('gpt-6-luna');
    expect(env.aiReasoningEffort).toBe('none');
  });

  it('calls OpenAI gpt-6-luna with max_completion_tokens and retries cleanly if an optional parameter is rejected', async () => {
    const fenced = '```json\n{"replyToGuest":"Sure!","detectedLanguage":"en","intent":"info_query","confidence":0.95,"department":null,"priority":"normal","formattedRequest":null}\n```';
    const parsed = parseAndValidateAiDecision(fenced);
    expect(parsed.replyToGuest).toBe('Sure!');
    expect(parsed.intent).toBe('info_query');

    const formatErr = Object.assign(new Error('Unsupported parameter: response_format'), {
      status: 400,
    });
    const mockCreate = vi
      .fn()
      .mockRejectedValueOnce(formatErr)
      .mockResolvedValueOnce({
        choices: [{ message: { content: fenced } }],
      });

    setLlmClientForTesting({
      chat: { completions: { create: mockCreate } },
    } as unknown as OpenAI);

    const raw = await callStructuredJsonCompletion('sys', 'usr');
    expect(raw).toContain('"replyToGuest":"Sure!"');
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls[0][0].model).toBe('gpt-6-luna');
    expect(mockCreate.mock.calls[0][0].max_completion_tokens).toBe(700);
    expect(mockCreate.mock.calls[0][0].reasoning_effort).toBe('none');
    expect(mockCreate.mock.calls[1][0].response_format).toBeUndefined();
  });

  it('embeds dynamic departments and mandatory menu-order permission rule without hardcoded item-to-category lists', () => {
    const customDepartments = [
      { code: 'housekeeping', name: 'Housekeeping' },
      { code: 'spa_wellness', name: 'Spa & Wellness' },
      { code: 'valet_parking', name: 'Valet Parking' },
      { code: 'reception', name: 'Reception & Front Desk' },
    ];
    const prompt = buildGuestConciergeSystemPrompt({
      ...sampleContext,
      availableDepartments: customDepartments,
    });

    expect(prompt).toContain('SECURITY, SCOPE & SAFETY GUARDRAILS');
    expect(prompt).toContain('Sorry, this is out of my expertise.');
    expect(prompt).toContain('cross_room_blocked');
    expect(prompt).toContain('MANDATORY PERMISSION RULE BEFORE PLACING ANY FOOD / BEVERAGE MENU ORDER');
    expect(prompt).toContain('order_confirmation_pending');
    expect(prompt).toContain('"spa_wellness" (Spa & Wellness)');
    expect(prompt).toContain('"valet_parking" (Valet Parking)');
    expect(prompt).toContain('Room No: 305');
    expect(prompt).toContain('CLEAR ENGLISH');
    expect(prompt).toContain('[WIFI] SignatureInn_Guest_5G');
    // Confirm hardcoded item catalogs were removed from the prompt
    expect(prompt).not.toContain('towels, pillows, blankets');
    expect(prompt).not.toContain('plumbing, electrical, TV');
  });

  it('blocks ticket creation whenever intent is order_confirmation_pending even if LLM populates department', () => {
    const routed = resolveDepartmentRouting(
      {
        replyToGuest: 'Would you like me to confirm and place your order for 1x Hot Coffee Pot to Room 305?',
        detectedLanguage: 'en',
        intent: 'order_confirmation_pending',
        confidence: 0.96,
        department: DEPARTMENTS.RESTAURANT,
        priority: REQUEST_PRIORITY.NORMAL,
        formattedRequest: 'Order generated: 1 Hot Coffee Pot',
      },
      sampleContext
    );

    expect(routed.shouldCreateTicket).toBe(false);
    expect(routed.department).toBeNull();
    expect(routed.formattedRequest).toBeNull();
  });

  it('enriches formattedRequest with Room No and guest surname if omitted by LLM', () => {
    const routed = resolveDepartmentRouting(
      {
        replyToGuest: 'Sending coffee right away!',
        detectedLanguage: 'en',
        intent: 'service_request',
        confidence: 0.92,
        department: DEPARTMENTS.RESTAURANT,
        priority: REQUEST_PRIORITY.NORMAL,
        formattedRequest: '1 Hot Coffee Pot',
      },
      sampleContext
    );

    expect(routed.shouldCreateTicket).toBe(true);
    expect(routed.department).toBe(DEPARTMENTS.RESTAURANT);
    expect(routed.isFallbackToReception).toBe(false);
    expect(routed.formattedRequest).toContain('Room No: 305');
    expect(routed.formattedRequest).toContain('Rostova');
  });

  it('generates localized completion messages across multiple languages when offline', async () => {
    setLlmClientForTesting(null);

    const hiMsg = await generateRequestCompletionMessage({
      hotelName: 'Hotel Signature Inn',
      roomNumber: '305',
      guestName: 'Ms. Rostova',
      summaryText: 'Extra pillows',
      department: DEPARTMENTS.HOUSEKEEPING,
      targetLanguage: 'hi',
    });
    expect(hiMsg).toContain('305');

    const frMsg = await generateRequestCompletionMessage({
      hotelName: 'Hotel Signature Inn',
      roomNumber: '305',
      guestName: 'Ms. Rostova',
      summaryText: 'Extra pillows',
      department: DEPARTMENTS.HOUSEKEEPING,
      targetLanguage: 'fr',
    });
    expect(frMsg).toContain('305');
  });

  it('preserves production HTTPS domains untouched in resolveMobileAccessibleBaseUrl', () => {
    const prodUrl = resolveMobileAccessibleBaseUrl('https://concierge.signatureinn.com/');
    expect(prodUrl).toBe('https://concierge.signatureinn.com');
  });
});
