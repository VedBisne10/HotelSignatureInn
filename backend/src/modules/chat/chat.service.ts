import mongoose from 'mongoose';
import { env } from '../../config/env';
import { REQUEST_STATUS } from '../../constants';
import { runWithSystemRls } from '../../middleware/rlsContext';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAdmins, emitToStay } from '../../sockets/socket.server';
import { GuestJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import {
  generateRequestCompletionMessage,
  processGuestChatTurn,
} from '../ai/ai.service';
import { sanitizeAndRedactGuestInput } from '../ai/guardrails.service';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { getReceptionContactNumber } from '../hotels/hotels.service';
import { getFormattedKnowledgeContextForAI } from '../knowledge-base/knowledgebase.service';
import {
  IServiceRequestDocument,
  ServiceRequestModel,
} from '../requests/requests.model';
import { createRoutedServiceRequest } from '../requests/requests.service';
import { ChatMessageModel } from './chat.model';

export const GUEST_QUICK_REPLY_CHIPS = [
  {
    id: 'housekeeping',
    label: 'Extra Towels',
    prompt: 'Could you please send 2 extra fresh bath towels to our room?',
  },
  {
    id: 'cleaning',
    label: 'Room Cleaning',
    prompt: 'Please send housekeeping to clean our room.',
  },
  {
    id: 'maintenance',
    label: 'Maintenance Help',
    prompt: 'We need maintenance assistance in our room.',
  },
  {
    id: 'reception',
    label: 'Ask Reception',
    prompt: 'Please connect me with Reception for assistance.',
  },
] as const;

export const getGuestChatState = async (stayId: string) => {
  const [messages, activeRequests] = await Promise.all([
    ChatMessageModel.find({ stayId }).sort({ createdAt: 1 }).limit(150),
    ServiceRequestModel.find({ stayId }).sort({ createdAt: -1 }).limit(50),
  ]);

  return {
    messages,
    requests: activeRequests,
    quickReplies: GUEST_QUICK_REPLY_CHIPS,
  };
};

export const getStayTranscriptForStaff = async (stayId: string) => {
  const messages = await ChatMessageModel.find({ stayId })
    .sort({ createdAt: 1 })
    .limit(300);
  return { stayId, messages };
};

export const clearStayChatTranscript = async (stayId: string) => {
  const result = await ChatMessageModel.deleteMany({ stayId });
  const deletedCount = result.deletedCount ?? 0;

  const payload = { stayId, deletedCount };
  emitToStay(stayId, SOCKET_EVENTS.CHAT_CLEARED, payload);
  emitToAdmins(SOCKET_EVENTS.CHAT_CLEARED, payload);

  return payload;
};

export const deleteSingleChatMessage = async (messageId: string) => {
  const deleted = await ChatMessageModel.findByIdAndDelete(messageId);
  if (!deleted) {
    throw new AppError('Chat message not found.', 404, 'CHAT_MESSAGE_NOT_FOUND');
  }

  const payload = {
    messageId: String(deleted._id),
    stayId: String(deleted.stayId),
  };

  emitToStay(payload.stayId, SOCKET_EVENTS.CHAT_MESSAGE_DELETED, payload);
  emitToAdmins(SOCKET_EVENTS.CHAT_MESSAGE_DELETED, payload);

  return payload;
};

export const sendGuestChatMessage = async (
  guestAuth: GuestJwtPayload,
  rawText: string
) => {
  const stay = await GuestSessionModel.findById(guestAuth.stayId);
  if (!stay || stay.status !== 'active') {
    throw new AppError(
      'Your stay session has ended. Please contact Reception if you need assistance.',
      410,
      'STAY_CHECKED_OUT'
    );
  }

  // Guardrail 1: Per-Room Daily AI Message Quota (Default: 50 messages / 24h per room during testing)
  const canCountDailyMessages =
    mongoose.connection.readyState === 1 ||
    'mock' in (ChatMessageModel.countDocuments as unknown as Record<string, unknown>);

  if (canCountDailyMessages) {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const dailyCount = await ChatMessageModel.countDocuments({
      stayId: guestAuth.stayId,
      sender: 'guest',
      createdAt: { $gte: twentyFourHoursAgo },
    });

    if (dailyCount >= env.AI_DAILY_MESSAGE_LIMIT_PER_ROOM) {
      const receptionContact = await getReceptionContactNumber();
      throw new AppError(
        `Your room has reached the daily limit of ${env.AI_DAILY_MESSAGE_LIMIT_PER_ROOM} AI Concierge messages. Please contact Reception directly on ${receptionContact} for immediate assistance.`,
        429,
        'DAILY_ROOM_AI_LIMIT_REACHED'
      );
    }
  }

  // Guardrail 2 & 6: Redact sensitive payment card / CVV / OTP PII before storing in MongoDB or sending to OpenAI
  const { sanitizedText, hadPaymentPii } = sanitizeAndRedactGuestInput(rawText);

  // Load recent conversation context prior to inserting the new message
  const recentDocs = await ChatMessageModel.find({ stayId: guestAuth.stayId })
    .sort({ createdAt: -1 })
    .limit(8);

  const orderedRecentDocs = [...recentDocs].reverse();
  const recentMessages = orderedRecentDocs.map((doc) => ({
    sender: doc.sender,
    text: doc.text,
    intent: doc.intent,
  }));
  const lastAiDoc = [...orderedRecentDocs].reverse().find((doc) => doc.sender === 'ai');

  const guestDisplayName = `${guestAuth.firstName} ${guestAuth.lastName}`.trim();

  const guestMessage = await ChatMessageModel.create({
    stayId: guestAuth.stayId,
    guestMemberId: mongoose.isValidObjectId(guestAuth.sub) ? guestAuth.sub : undefined,
    guestName: guestDisplayName,
    sender: 'guest',
    text: sanitizedText,
    detectedLanguage: guestAuth.preferredLanguage || 'en',
  });

  emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_NEW_MESSAGE, guestMessage);
  emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_AI_TYPING, { isTyping: true });

  try {
    const [knowledgeContext, receptionContact] = await Promise.all([
      getFormattedKnowledgeContextForAI(),
      getReceptionContactNumber(),
    ]);

    const aiResult = await processGuestChatTurn({
      hotelName: env.HOTEL_NAME,
      roomNumber: stay.roomNumber,
      guestFirstName: guestAuth.firstName,
      guestLastName: guestAuth.lastName,
      preferredLanguage: guestAuth.preferredLanguage,
      receptionContact,
      knowledgeContext,
      recentMessages,
      lastAiIntent: lastAiDoc?.intent,
      enforceTwoStepOrderLock: true,
      hadPaymentPii,
      guestMessage: sanitizedText,
    });

    // Persist updated guest language preference for future completion notifications
    const member = stay.guests.find((g) => String(g._id) === guestAuth.sub);
    if (member && aiResult.detectedLanguage && member.preferredLanguage !== aiResult.detectedLanguage) {
      member.preferredLanguage = aiResult.detectedLanguage;
      await stay.save();
    }

    let serviceRequest: IServiceRequestDocument | null = null;

    if (
      aiResult.routing.shouldCreateTicket &&
      aiResult.routing.department &&
      aiResult.routing.formattedRequest
    ) {
      const sixtySecondsAgo = new Date(Date.now() - 60 * 1000);
      const existingDuplicate = await ServiceRequestModel.findOne({
        stayId: guestAuth.stayId,
        department: aiResult.routing.department,
        summaryText: aiResult.routing.formattedRequest,
        status: REQUEST_STATUS.PENDING,
        createdAt: { $gte: sixtySecondsAgo },
      });

      if (existingDuplicate) {
        serviceRequest = existingDuplicate;
      } else {
        serviceRequest = await createRoutedServiceRequest({
          stayId: guestAuth.stayId,
          guestMemberId: guestAuth.sub,
          roomNumber: stay.roomNumber,
          guestName: `Mr./Ms. ${guestAuth.lastName} (${guestDisplayName})`,
          department: aiResult.routing.department,
          summaryText: aiResult.routing.formattedRequest,
          originalGuestText: sanitizedText,
          detectedLanguage: aiResult.detectedLanguage,
          isFallbackToReception: aiResult.routing.isFallbackToReception,
          priority: aiResult.routing.priority,
        });
      }
    }

    const aiMessage = await ChatMessageModel.create({
      stayId: guestAuth.stayId,
      sender: 'ai',
      text: aiResult.replyToGuest,
      detectedLanguage: aiResult.detectedLanguage,
      intent: aiResult.intent,
      linkedRequestId: serviceRequest?._id,
    });

    emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_AI_TYPING, { isTyping: false });
    emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_NEW_MESSAGE, aiMessage);

    return {
      guestMessage,
      aiMessage,
      serviceRequest,
      routing: aiResult.routing,
    };
  } catch (error) {
    emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_AI_TYPING, { isTyping: false });
    throw error;
  }
};

/**
 * Triggered automatically whenever a Department or Reception marks a ServiceRequest
 * as `completed`: generates a polite completion message in the guest's language,
 * saves it to the stay's chat history, and pushes it live via Socket.IO.
 */
export const notifyGuestOnRequestCompletion = async (
  requestDoc: IServiceRequestDocument
): Promise<string> =>
  runWithSystemRls(async () => {
    const completionText = await generateRequestCompletionMessage({
      hotelName: env.HOTEL_NAME,
      roomNumber: requestDoc.roomNumber,
      guestName: requestDoc.guestName,
      summaryText: requestDoc.summaryText,
      department: requestDoc.department,
      targetLanguage: requestDoc.detectedLanguage || 'en',
    });

    const aiCompletionMsg = await ChatMessageModel.create({
      stayId: requestDoc.stayId,
      sender: 'ai',
      text: completionText,
      detectedLanguage: requestDoc.detectedLanguage || 'en',
      intent: 'service_request',
      linkedRequestId: requestDoc._id,
    });

    emitToStay(
      String(requestDoc.stayId),
      SOCKET_EVENTS.CHAT_NEW_MESSAGE,
      aiCompletionMsg
    );

    return completionText;
  });
