import mongoose from 'mongoose';
import { env } from '../../config/env';
import { REQUEST_STATUS } from '../../constants';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAdmins, emitToStay } from '../../sockets/socket.server';
import { GuestJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import {
  generateRequestCompletionMessage,
  processGuestChatTurn,
} from '../ai/ai.service';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { getFormattedKnowledgeContextForAI } from '../knowledge-base/knowledgebase.service';
import {
  IServiceRequestDocument,
  ServiceRequestModel,
} from '../requests/requests.model';
import { createRoutedServiceRequest } from '../requests/requests.service';
import { ChatMessageModel } from './chat.model';

export const GUEST_QUICK_REPLY_CHIPS = [
  {
    id: 'menu',
    label: 'Room Service Menu',
    prompt: 'What items are on the room service menu and what are the prices?',
  },
  {
    id: 'housekeeping',
    label: 'Extra Towels / Housekeeping',
    prompt: 'Could you please send 2 extra fresh bath towels to our room?',
  },
  {
    id: 'wifi_timings',
    label: 'Wi-Fi & Timings',
    prompt: 'What is the Wi-Fi password, breakfast hours, and check-out time?',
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

  // Load recent conversation context prior to inserting the new message
  const recentDocs = await ChatMessageModel.find({ stayId: guestAuth.stayId })
    .sort({ createdAt: -1 })
    .limit(8);

  const recentMessages = [...recentDocs].reverse().map((doc) => ({
    sender: doc.sender,
    text: doc.text,
  }));

  const guestDisplayName = `${guestAuth.firstName} ${guestAuth.lastName}`.trim();

  const guestMessage = await ChatMessageModel.create({
    stayId: guestAuth.stayId,
    guestMemberId: mongoose.isValidObjectId(guestAuth.sub) ? guestAuth.sub : undefined,
    guestName: guestDisplayName,
    sender: 'guest',
    text: rawText.trim(),
    detectedLanguage: guestAuth.preferredLanguage || 'en',
  });

  emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_NEW_MESSAGE, guestMessage);
  emitToStay(guestAuth.stayId, SOCKET_EVENTS.CHAT_AI_TYPING, { isTyping: true });

  try {
    const knowledgeContext = await getFormattedKnowledgeContextForAI();

    const aiResult = await processGuestChatTurn({
      hotelName: env.HOTEL_NAME,
      roomNumber: stay.roomNumber,
      guestFirstName: guestAuth.firstName,
      guestLastName: guestAuth.lastName,
      preferredLanguage: guestAuth.preferredLanguage,
      knowledgeContext,
      recentMessages,
      guestMessage: rawText.trim(),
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
          originalGuestText: rawText.trim(),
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
): Promise<string> => {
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
};
