import { Request, Response } from 'express';
import { AppError, asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  clearStayChatTranscript,
  deleteSingleChatMessage,
  getGuestChatState,
  getStayTranscriptForStaff,
  sendGuestChatMessage,
} from './chat.service';

export const getGuestChatHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.guest) {
      throw new AppError('Active guest session required.', 403, 'GUEST_ONLY');
    }
    const state = await getGuestChatState(req.guest.stayId);
    return sendSuccess(res, state, 'Guest chat history retrieved');
  }
);

export const sendGuestChatMessageController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.guest) {
      throw new AppError('Active guest session required.', 403, 'GUEST_ONLY');
    }
    const result = await sendGuestChatMessage(req.guest, req.body.text);
    return sendSuccess(res, result, 'Message processed', 201);
  }
);

export const getStayTranscriptController = asyncHandler(
  async (req: Request, res: Response) => {
    const transcript = await getStayTranscriptForStaff(String(req.params.stayId));
    return sendSuccess(res, transcript, 'Stay chat transcript retrieved');
  }
);

export const clearStayTranscriptController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await clearStayChatTranscript(String(req.params.stayId));
    return sendSuccess(res, result, 'Room chat history cleared');
  }
);

export const deleteSingleChatMessageController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await deleteSingleChatMessage(String(req.params.messageId));
    return sendSuccess(res, result, 'Chat message deleted');
  }
);
