import mongoose from 'mongoose';
import OpenAI from 'openai';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { DEPARTMENTS, REQUEST_STATUS, ROLES } from '../../src/constants';
import { setOpenAIClientForTesting } from '../../src/modules/ai/llm.service';
import { ChatMessageModel } from '../../src/modules/chat/chat.model';
import { GUEST_QUICK_REPLY_CHIPS } from '../../src/modules/chat/chat.service';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { KnowledgeItemModel } from '../../src/modules/knowledge-base/knowledgebase.model';
import { getFormattedKnowledgeContextForAI } from '../../src/modules/knowledge-base/knowledgebase.service';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { ServiceRequestModel } from '../../src/modules/requests/requests.model';
import { signGuestToken, signStaffToken } from '../../src/utils/generateToken';

describe('Phase 4 Separate OpenAI Module, Multi-Language Routing & Completion Hook', () => {
  const app = createApp();

  const stayId = new mongoose.Types.ObjectId();
  const guestMemberId = new mongoose.Types.ObjectId();
  const qrToken = 'phase4-qr-token-room-101';

  const guestToken = signGuestToken({
    sub: guestMemberId.toString(),
    stayId: stayId.toString(),
    qrToken,
    roomNumber: '101',
    firstName: 'John',
    lastName: 'Winston',
    preferredLanguage: 'en',
  });

  const restaurantStaffToken = signStaffToken({
    sub: new mongoose.Types.ObjectId().toString(),
    email: 'chef@signatureinn.com',
    name: 'Restaurant Desk',
    role: ROLES.DEPARTMENT_STAFF,
    department: DEPARTMENTS.RESTAURANT,
  });

  afterEach(() => {
    setOpenAIClientForTesting(null);
    vi.restoreAllMocks();
  });

  const mockActiveGuestStay = () => {
    const stayDoc = new GuestSessionModel({
      _id: stayId,
      roomNumber: '101',
      status: 'active',
      expectedCheckOutAt: new Date(Date.now() + 86400000),
      guests: [
        {
          _id: guestMemberId,
          firstName: 'John',
          lastName: 'Winston',
          isPrimary: true,
          qrToken,
          preferredLanguage: 'en',
          isActive: true,
        },
      ],
    });
    vi.spyOn(stayDoc, 'save').mockResolvedValue(stayDoc);

    vi.spyOn(QRCodeModel, 'exists').mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValue({ _id: stayId });
    vi.spyOn(GuestSessionModel, 'findById').mockResolvedValue(stayDoc);

    vi.spyOn(ChatMessageModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([]),
      }),
    } as unknown as ReturnType<typeof ChatMessageModel.find>);

    vi.spyOn(ChatMessageModel, 'create').mockImplementation((async (doc: unknown) => {
      return new ChatMessageModel(doc as Record<string, unknown>);
    }) as unknown as typeof ChatMessageModel.create);

    vi.spyOn(KnowledgeItemModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([
        new KnowledgeItemModel({
          category: 'restaurant_menu',
          title: 'Chicken Soup',
          content: 'Warm herb chicken soup',
          price: 12,
          currency: 'USD',
          isAvailable: true,
          isActive: true,
        }),
      ]),
    } as unknown as ReturnType<typeof KnowledgeItemModel.find>);

    return stayDoc;
  };

  it('seeks guest permission first for a Spanish food order and only creates the English Restaurant ticket after confirmation', async () => {
    const stayDoc = mockActiveGuestStay();

    const mockCreateCompletion = vi
      .fn()
      // Turn 1: AI asks permission before placing menu order
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                replyToGuest:
                  'Con gusto, Sr. Winston. ¿Desea que confirme y envíe su pedido de 1x Sopa de Pollo ($12) a la habitación 101?',
                detectedLanguage: 'es',
                intent: 'order_confirmation_pending',
                confidence: 0.97,
                department: null,
                priority: 'normal',
                formattedRequest: null,
              }),
            },
          },
        ],
      })
      // Turn 2: Guest grants permission -> AI places the Restaurant ticket
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                replyToGuest:
                  '¡Confirmado, Sr. Winston! Hemos enviado su pedido de sopa de pollo a nuestro restaurante para la habitación 101.',
                detectedLanguage: 'es',
                intent: 'service_request',
                confidence: 0.98,
                department: 'restaurant',
                priority: 'normal',
                formattedRequest: 'Order generated: 1x Chicken Soup for Room No: 101 / Mr. Winston',
              }),
            },
          },
        ],
      });

    setOpenAIClientForTesting({
      chat: { completions: { create: mockCreateCompletion } },
    } as unknown as OpenAI);

    const createTicketSpy = vi
      .spyOn(ServiceRequestModel, 'create')
      .mockImplementation((async (doc: unknown) => {
        return new ServiceRequestModel(doc as Record<string, unknown>);
      }) as unknown as typeof ServiceRequestModel.create);
    vi.spyOn(ServiceRequestModel, 'findOne').mockResolvedValue(null);

    // Step 1: Initial menu order request -> must seek permission first
    const step1Res = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'Hola, quisiera pedir una sopa de pollo por favor' });

    expect(step1Res.status).toBe(201);
    expect(step1Res.body.data.aiMessage.detectedLanguage).toBe('es');
    expect(step1Res.body.data.aiMessage.intent).toBe('order_confirmation_pending');
    expect(step1Res.body.data.serviceRequest).toBeNull();
    expect(step1Res.body.data.routing.shouldCreateTicket).toBe(false);
    expect(createTicketSpy).not.toHaveBeenCalled();

    // Simulate chat history containing Turn 1 messages before Turn 2 confirmation
    vi.spyOn(ChatMessageModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([
          new ChatMessageModel({
            stayId,
            sender: 'ai',
            text: step1Res.body.data.aiMessage.text,
            intent: 'order_confirmation_pending',
          }),
          new ChatMessageModel({
            stayId,
            sender: 'guest',
            text: 'Hola, quisiera pedir una sopa de pollo por favor',
          }),
        ]),
      }),
    } as unknown as ReturnType<typeof ChatMessageModel.find>);

    // Step 2: Guest confirms -> Restaurant order ticket created in English
    const step2Res = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'Sí, por favor confirma mi pedido' });

    expect(step2Res.status).toBe(201);
    expect(step2Res.body.data.aiMessage.detectedLanguage).toBe('es');
    expect(step2Res.body.data.aiMessage.intent).toBe('service_request');
    expect(step2Res.body.data.serviceRequest).toBeTruthy();
    expect(step2Res.body.data.serviceRequest.department).toBe(DEPARTMENTS.RESTAURANT);
    expect(step2Res.body.data.serviceRequest.summaryText).toBe(
      'Order generated: 1x Chicken Soup for Room No: 101 / Mr. Winston'
    );
    expect(createTicketSpy).toHaveBeenCalledTimes(1);
    expect(stayDoc.guests[0].preferredLanguage).toBe('es');
  });

  it('enforces two-step menu order permission and compacts menu token context even in offline fallback mode', async () => {
    mockActiveGuestStay();
    setOpenAIClientForTesting(null);

    // Compact menu formatting omits verbose dish prose to save LLM input tokens
    const compactContext = await getFormattedKnowledgeContextForAI();
    expect(compactContext).toBe('[RESTAURANT MENU | Available] Chicken Soup - USD 12');
    expect(compactContext).not.toContain('Warm herb chicken soup');

    const createTicketSpy = vi
      .spyOn(ServiceRequestModel, 'create')
      .mockImplementation((async (doc: unknown) => {
        return new ServiceRequestModel(doc as Record<string, unknown>);
      }) as unknown as typeof ServiceRequestModel.create);
    vi.spyOn(ServiceRequestModel, 'findOne').mockResolvedValue(null);

    // Turn 1: Guest asks for Chicken Soup -> offline fallback seeks permission first
    const askRes = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'I would like to order 1x Chicken Soup' });

    expect(askRes.status).toBe(201);
    expect(askRes.body.data.aiMessage.intent).toBe('order_confirmation_pending');
    expect(askRes.body.data.serviceRequest).toBeNull();
    expect(createTicketSpy).not.toHaveBeenCalled();

    // Mock Turn 1 AI permission prompt in history
    vi.spyOn(ChatMessageModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([
          new ChatMessageModel({
            stayId,
            sender: 'ai',
            text: askRes.body.data.aiMessage.text,
            intent: 'order_confirmation_pending',
          }),
        ]),
      }),
    } as unknown as ReturnType<typeof ChatMessageModel.find>);

    // Turn 2a: If guest cancels -> no ticket created
    const cancelRes = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'No, please cancel the order.' });

    expect(cancelRes.status).toBe(201);
    expect(cancelRes.body.data.aiMessage.intent).toBe('info_query');
    expect(cancelRes.body.data.serviceRequest).toBeNull();
    expect(createTicketSpy).not.toHaveBeenCalled();

    // Turn 2b: If guest confirms -> Restaurant ticket created
    const confirmRes = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'Yes, please confirm and place my order.' });

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.data.aiMessage.intent).toBe('service_request');
    expect(confirmRes.body.data.serviceRequest).toBeTruthy();
    expect(confirmRes.body.data.serviceRequest.department).toBe(DEPARTMENTS.RESTAURANT);
    expect(confirmRes.body.data.serviceRequest.summaryText).toContain('Chicken Soup');
    expect(confirmRes.body.data.serviceRequest.summaryText).toContain('Room No: 101');
    expect(createTicketSpy).toHaveBeenCalledTimes(1);
  });

  it('answers pure hotel info queries without creating a service ticket', async () => {
    mockActiveGuestStay();

    const mockCreateCompletion = vi.fn().mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              replyToGuest: 'Breakfast is served from 7:00 AM to 10:30 AM, and check-out is at 11:00 AM.',
              detectedLanguage: 'en',
              intent: 'info_query',
              confidence: 0.98,
              department: null,
              priority: 'normal',
              formattedRequest: null,
            }),
          },
        },
      ],
    });

    setOpenAIClientForTesting({
      chat: { completions: { create: mockCreateCompletion } },
    } as unknown as OpenAI);

    const createSpy = vi.spyOn(ServiceRequestModel, 'create');

    const res = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'What time is breakfast and check-out?' });

    expect(res.status).toBe(201);
    expect(res.body.data.serviceRequest).toBeNull();
    expect(res.body.data.routing.shouldCreateTicket).toBe(false);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('automatically falls back to Reception when AI confidence is low or request is ambiguous', async () => {
    mockActiveGuestStay();

    const mockCreateCompletion = vi.fn().mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              replyToGuest: 'I have forwarded your special inquiry to our Front Desk Reception team to assist you personally.',
              detectedLanguage: 'en',
              intent: 'service_request',
              confidence: 0.42, // Below 0.65 threshold -> must fall back to reception
              department: 'concierge',
              priority: 'normal',
              formattedRequest: 'Special arrangement inquiry',
            }),
          },
        },
      ],
    });

    setOpenAIClientForTesting({
      chat: { completions: { create: mockCreateCompletion } },
    } as unknown as OpenAI);

    vi.spyOn(ServiceRequestModel, 'findOne').mockResolvedValueOnce(null);
    vi.spyOn(ServiceRequestModel, 'create').mockImplementationOnce((async (doc: unknown) => {
      return new ServiceRequestModel(doc as Record<string, unknown>);
    }) as unknown as typeof ServiceRequestModel.create);

    const res = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: 'Can I arrange a corporate buyout next month?' });

    expect(res.status).toBe(201);
    expect(res.body.data.serviceRequest.department).toBe(DEPARTMENTS.RECEPTION);
    expect(res.body.data.serviceRequest.isFallbackToReception).toBe(true);
    expect(res.body.data.serviceRequest.summaryText).toContain('Room No: 101');
  });

  it('generates an AI completion message in the guest language when department marks request completed', async () => {
    const ticketDoc = new ServiceRequestModel({
      stayId,
      roomNumber: '101',
      guestName: 'Mr. Winston',
      department: DEPARTMENTS.RESTAURANT,
      summaryText: 'Order generated: Chicken Soup for Room No: 101 / Mr. Winston',
      originalGuestText: 'Hola, quisiera pedir una sopa de pollo por favor',
      detectedLanguage: 'es',
      status: REQUEST_STATUS.IN_PROGRESS,
    });
    vi.spyOn(ticketDoc, 'save').mockResolvedValue(ticketDoc);
    vi.spyOn(ServiceRequestModel, 'findById').mockResolvedValueOnce(ticketDoc);

    const createdChatMessages: unknown[] = [];
    vi.spyOn(ChatMessageModel, 'create').mockImplementation((async (doc: unknown) => {
      createdChatMessages.push(doc);
      return new ChatMessageModel(doc as Record<string, unknown>);
    }) as unknown as typeof ChatMessageModel.create);

    const mockCompletionMsg =
      '¡Su pedido de sopa de pollo para la habitación 101 ha sido completado! Esperamos que esté satisfecho con nuestro servicio.';
    const mockCreateCompletion = vi.fn().mockResolvedValue({
      choices: [{ message: { content: mockCompletionMsg } }],
    });

    setOpenAIClientForTesting({
      chat: { completions: { create: mockCreateCompletion } },
    } as unknown as OpenAI);

    const completeRes = await request(app)
      .patch(`/api/requests/${ticketDoc._id}/status`)
      .set('Authorization', `Bearer ${restaurantStaffToken}`)
      .send({ status: REQUEST_STATUS.COMPLETED });

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe(REQUEST_STATUS.COMPLETED);
    expect(completeRes.body.data.completionAiMessage).toBe(mockCompletionMsg);
    expect(createdChatMessages).toHaveLength(1);
  });

  it('routes both singular and plural housekeeping items (including quick-reply towels) when OpenAI is unavailable', async () => {
    mockActiveGuestStay();
    setOpenAIClientForTesting(null);

    vi.spyOn(ServiceRequestModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(ServiceRequestModel, 'create').mockImplementation((async (doc: unknown) => {
      return new ServiceRequestModel(doc as Record<string, unknown>);
    }) as unknown as typeof ServiceRequestModel.create);

    const housekeepingChip = GUEST_QUICK_REPLY_CHIPS.find((c) => c.id === 'housekeeping')!;

    // Plural quick-reply ("towels")
    const pluralRes = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ text: housekeepingChip.prompt });

    expect(pluralRes.status).toBe(201);
    expect(pluralRes.body.data.serviceRequest.department).toBe(DEPARTMENTS.HOUSEKEEPING);
    expect(pluralRes.body.data.serviceRequest.isFallbackToReception).toBe(false);

    // Singular ("pillow") and plural ("blankets", "soaps", "shampoos")
    for (const msg of [
      'Need one extra pillow please',
      'Could we get two blankets and extra soaps and shampoos?',
    ]) {
      const res = await request(app)
        .post('/api/chat/message')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ text: msg });

      expect(res.status).toBe(201);
      expect(res.body.data.serviceRequest.department).toBe(DEPARTMENTS.HOUSEKEEPING);
    }
  });
});
