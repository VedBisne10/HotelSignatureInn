import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  discoverTelegramChats,
  getStaffNotificationConfig,
  removeStaffPushSubscription,
  saveStaffPushSubscription,
  saveTelegramBotToken,
  sendTestPushToStaff,
  sendTestTelegramAlert,
  updateDepartmentTelegramChatId,
  updateMyTelegramChatId,
} from './notifications.service';

export const getNotificationConfigController = asyncHandler(
  async (req: Request, res: Response) => {
    const config = await getStaffNotificationConfig(req.staff!);
    return sendSuccess(res, config, 'Notification configuration retrieved');
  }
);

export const subscribePushController = asyncHandler(async (req: Request, res: Response) => {
  const saved = await saveStaffPushSubscription(req.staff!, req.body);
  return sendSuccess(res, saved, 'Phone push notifications enabled', 201);
});

export const unsubscribePushController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await removeStaffPushSubscription(req.staff!, req.body?.endpoint);
    return sendSuccess(res, result, 'Phone push notifications disabled');
  }
);

export const testPushController = asyncHandler(async (req: Request, res: Response) => {
  const result = await sendTestPushToStaff(req.staff!);
  return sendSuccess(res, result, 'Test push notification sent');
});

export const saveTelegramBotController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await saveTelegramBotToken(req.body.botToken);
    return sendSuccess(res, result, 'Telegram bot configuration updated');
  }
);

export const updateMyTelegramController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateMyTelegramChatId(req.staff!, req.body.telegramChatId);
    return sendSuccess(res, result, 'Personal Telegram Chat ID saved');
  }
);

export const updateDepartmentTelegramController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await updateDepartmentTelegramChatId(
      req.body.departmentCode,
      req.body.telegramChatId
    );
    return sendSuccess(res, result, 'Department Telegram Chat ID updated');
  }
);

export const discoverTelegramChatsController = asyncHandler(
  async (_req: Request, res: Response) => {
    const chats = await discoverTelegramChats();
    return sendSuccess(res, chats, 'Recent Telegram chats retrieved');
  }
);

export const testTelegramController = asyncHandler(async (req: Request, res: Response) => {
  const result = await sendTestTelegramAlert(req.staff!, req.body?.chatId);
  return sendSuccess(res, result, 'Test Telegram alert sent');
});
