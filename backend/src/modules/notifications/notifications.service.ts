import mongoose from 'mongoose';
import * as webpushImport from 'web-push';
import { env } from '../../config/env';
import { ROLES } from '../../constants';
import { runWithSystemRls } from '../../middleware/rlsContext';
import { StaffJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import { logger } from '../../utils/logger';
import { resolveMobileAccessibleBaseUrl } from '../../utils/networkIp';
import { DepartmentModel } from '../departments/departments.model';
import { EmployeeModel } from '../employees/employees.model';
import { IEmployeePushSubscription } from '../employees/employees.types';
import { getSingleHotelConfigDoc } from '../hotels/hotels.service';
import { KnowledgeItemModel } from '../knowledge-base/knowledgebase.model';
import { IServiceRequestDocument } from '../requests/requests.model';
import { SubscribePushInput } from './notifications.validation';

const webpush = (
  (webpushImport as unknown as { default?: typeof webpushImport }).default || webpushImport
) as typeof webpushImport;

interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
}

let cachedVapidKeys: VapidKeyPair | null = null;

const maskSecretHint = (secret: string): string | null => {
  const trimmed = secret.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 6) return '••••••';
  return `••••••${trimmed.slice(-4)}`;
};

export const ensureVapidKeys = async (): Promise<VapidKeyPair> => {
  if (env.VAPID_PUBLIC_KEY.trim() && env.VAPID_PRIVATE_KEY.trim()) {
    const pair = {
      publicKey: env.VAPID_PUBLIC_KEY.trim(),
      privateKey: env.VAPID_PRIVATE_KEY.trim(),
    };
    webpush.setVapidDetails(env.VAPID_SUBJECT, pair.publicKey, pair.privateKey);
    return pair;
  }

  if (cachedVapidKeys) {
    webpush.setVapidDetails(env.VAPID_SUBJECT, cachedVapidKeys.publicKey, cachedVapidKeys.privateKey);
    return cachedVapidKeys;
  }

  const canQueryHotel =
    mongoose.connection.readyState === 1 ||
    'mock' in (KnowledgeItemModel.findOne as unknown as Record<string, unknown>);

  if (canQueryHotel) {
    const hotel = await KnowledgeItemModel.findOne({ category: 'hotel_profile' }).select(
      '+vapidPublicKey +vapidPrivateKey'
    );
    if (hotel?.vapidPublicKey && hotel?.vapidPrivateKey) {
      cachedVapidKeys = {
        publicKey: hotel.vapidPublicKey,
        privateKey: hotel.vapidPrivateKey,
      };
      webpush.setVapidDetails(
        env.VAPID_SUBJECT,
        cachedVapidKeys.publicKey,
        cachedVapidKeys.privateKey
      );
      return cachedVapidKeys;
    }

    const generated = webpush.generateVAPIDKeys();
    const targetHotel = hotel || (await getSingleHotelConfigDoc());
    targetHotel.vapidPublicKey = generated.publicKey;
    targetHotel.vapidPrivateKey = generated.privateKey;
    await targetHotel.save();

    cachedVapidKeys = generated;
    webpush.setVapidDetails(
      env.VAPID_SUBJECT,
      cachedVapidKeys.publicKey,
      cachedVapidKeys.privateKey
    );
    return cachedVapidKeys;
  }

  const ephemeral = webpush.generateVAPIDKeys();
  cachedVapidKeys = ephemeral;
  webpush.setVapidDetails(env.VAPID_SUBJECT, ephemeral.publicKey, ephemeral.privateKey);
  return ephemeral;
};

const getResolvedTelegramBotToken = async (): Promise<string> => {
  if (env.TELEGRAM_BOT_TOKEN.trim()) {
    return env.TELEGRAM_BOT_TOKEN.trim();
  }

  const canQueryHotel =
    mongoose.connection.readyState === 1 ||
    'mock' in (KnowledgeItemModel.findOne as unknown as Record<string, unknown>);

  if (!canQueryHotel) return '';

  const hotel = await KnowledgeItemModel.findOne({ category: 'hotel_profile' }).select(
    '+telegramBotToken'
  );
  return hotel?.telegramBotToken?.trim() || '';
};

export const getStaffNotificationConfig = async (staff: StaffJwtPayload) =>
  runWithSystemRls(async () => {
    const [vapid, botToken, employee, departments] = await Promise.all([
      ensureVapidKeys(),
      getResolvedTelegramBotToken(),
      mongoose.isValidObjectId(staff.sub)
        ? EmployeeModel.findById(staff.sub).select('+pushSubscriptions telegramChatId')
        : Promise.resolve(null),
      staff.role === ROLES.ADMIN
        ? DepartmentModel.find({ isActive: true })
            .sort({ code: 1 })
            .select('code name telegramChatId')
        : Promise.resolve([]),
    ]);

    const pushSubs = (employee?.pushSubscriptions || []).filter((s) => s.isActive !== false);

    return {
      vapidPublicKey: vapid.publicKey,
      myPushDeviceCount: pushSubs.length,
      myTelegramChatId: employee?.telegramChatId || '',
      telegramBotConfigured: Boolean(botToken),
      ...(staff.role === ROLES.ADMIN
        ? {
            telegramBotTokenMasked: maskSecretHint(botToken),
            departmentTargets: departments.map((d) => ({
              code: d.code,
              name: d.name,
              telegramChatId: d.telegramChatId || '',
            })),
          }
        : {}),
    };
  });

export const saveStaffPushSubscription = async (
  staff: StaffJwtPayload,
  input: SubscribePushInput
) =>
  runWithSystemRls(async () => {
    const endpoint = input.endpoint.trim();

    // Ensure an endpoint belongs only to the latest authenticated staff user
    await EmployeeModel.updateMany(
      { 'pushSubscriptions.endpoint': endpoint },
      { $pull: { pushSubscriptions: { endpoint } } }
    );

    const newEntry: IEmployeePushSubscription = {
      endpoint,
      keys: input.keys,
      userAgent: input.userAgent,
      isActive: true,
      updatedAt: new Date(),
    };

    const updated = await EmployeeModel.findByIdAndUpdate(
      staff.sub,
      {
        $push: {
          pushSubscriptions: {
            $each: [newEntry],
            $slice: -5,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      throw new AppError('Staff account not found.', 404, 'EMPLOYEE_NOT_FOUND');
    }

    return {
      endpoint,
      saved: true,
    };
  });

export const removeStaffPushSubscription = async (
  staff: StaffJwtPayload,
  endpoint?: string
) =>
  runWithSystemRls(async () => {
    if (endpoint) {
      await EmployeeModel.findByIdAndUpdate(staff.sub, {
        $pull: { pushSubscriptions: { endpoint: endpoint.trim() } },
      });
    } else {
      await EmployeeModel.findByIdAndUpdate(staff.sub, {
        $set: { pushSubscriptions: [] },
      });
    }
    return { removed: true };
  });

export const saveTelegramBotToken = async (botToken: string) => {
  const hotel = await getSingleHotelConfigDoc();
  const trimmed = botToken.trim();
  hotel.telegramBotToken = trimmed || undefined;
  await hotel.save();

  return {
    telegramBotConfigured: Boolean(trimmed),
    telegramBotTokenMasked: maskSecretHint(trimmed),
  };
};

export const updateMyTelegramChatId = async (staff: StaffJwtPayload, chatId: string) =>
  runWithSystemRls(async () => {
    const updated = await EmployeeModel.findByIdAndUpdate(
      staff.sub,
      { $set: { telegramChatId: chatId.trim() } },
      { new: true }
    );
    if (!updated) {
      throw new AppError('Staff account not found.', 404, 'EMPLOYEE_NOT_FOUND');
    }
    return { telegramChatId: updated.telegramChatId || '' };
  });

export const updateDepartmentTelegramChatId = async (
  departmentCode: string,
  chatId: string
) => {
  const updated = await DepartmentModel.findOneAndUpdate(
    { code: departmentCode.trim().toLowerCase() },
    { $set: { telegramChatId: chatId.trim() } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('Department not found.', 404, 'DEPARTMENT_NOT_FOUND');
  }
  return {
    code: updated.code,
    name: updated.name,
    telegramChatId: updated.telegramChatId || '',
  };
};

const sendRawTelegramMessage = async (
  botToken: string,
  chatId: string,
  text: string
): Promise<boolean> => {
  if (env.isTest) {
    return true;
  }

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId.trim(),
      text,
      disable_web_page_preview: true,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new AppError(
      `Telegram API rejected the message (${response.status}): ${errText.slice(0, 160)}`,
      502,
      'TELEGRAM_SEND_FAILED'
    );
  }
  return true;
};

export const discoverTelegramChats = async () => {
  const botToken = await getResolvedTelegramBotToken();
  if (!botToken) {
    throw new AppError(
      'Save your Telegram Bot Token first before scanning for chats.',
      400,
      'TELEGRAM_BOT_NOT_CONFIGURED'
    );
  }

  if (env.isTest) {
    return [];
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/getUpdates?limit=30`
  );
  if (!response.ok) {
    throw new AppError(
      'Could not connect to Telegram Bot API. Please verify your Bot Token.',
      400,
      'TELEGRAM_TOKEN_INVALID'
    );
  }

  const data = (await response.json()) as {
    ok: boolean;
    result?: Array<{
      message?: {
        chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
        text?: string;
      };
      edited_message?: {
        chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
        text?: string;
      };
      channel_post?: {
        chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
        text?: string;
      };
      my_chat_member?: {
        chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
      };
      chat_member?: {
        chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
      };
      callback_query?: {
        message?: {
          chat: { id: number; type: string; title?: string; username?: string; first_name?: string };
        };
      };
    }>;
  };

  const uniqueChats = new Map<
    string,
    { chatId: string; label: string; type: string; lastText?: string }
  >();

  for (const update of data.result || []) {
    const msg = update.message || update.edited_message || update.channel_post;
    const chat =
      msg?.chat ||
      update.my_chat_member?.chat ||
      update.chat_member?.chat ||
      update.callback_query?.message?.chat;
    if (!chat) continue;
    const id = String(chat.id);
    const label =
      chat.title ||
      [chat.first_name, chat.username ? `@${chat.username}` : ''].filter(Boolean).join(' ') ||
      `Chat ${id}`;
    uniqueChats.set(id, {
      chatId: id,
      label,
      type: chat.type,
      lastText: msg?.text,
    });
  }

  return Array.from(uniqueChats.values());
};

export const sendTestTelegramAlert = async (
  staff: StaffJwtPayload,
  explicitChatId?: string
) =>
  runWithSystemRls(async () => {
    const botToken = await getResolvedTelegramBotToken();
    if (!botToken) {
      throw new AppError(
        'Telegram Bot Token is not configured yet.',
        400,
        'TELEGRAM_BOT_NOT_CONFIGURED'
      );
    }

    let targetChatId = explicitChatId?.trim() || '';
    if (!targetChatId && mongoose.isValidObjectId(staff.sub)) {
      const emp = await EmployeeModel.findById(staff.sub).select('telegramChatId');
      targetChatId = emp?.telegramChatId?.trim() || '';
    }

    if (!targetChatId) {
      throw new AppError(
        'Please enter a Telegram Chat ID to test.',
        400,
        'TELEGRAM_CHAT_ID_REQUIRED'
      );
    }

    const portalUrl = resolveMobileAccessibleBaseUrl(env.FRONTEND_URL);
    await sendRawTelegramMessage(
      botToken,
      targetChatId,
      `🔔 ${env.HOTEL_NAME} — Test Alert\nMobile Telegram notifications are active for ${staff.name}.\nOpen Portal: ${portalUrl}/department`
    );

    return { sent: true, chatId: targetChatId };
  });

export const sendTestPushToStaff = async (staff: StaffJwtPayload) =>
  runWithSystemRls(async () => {
    const employee = await EmployeeModel.findById(staff.sub).select('+pushSubscriptions');
    const subs = (employee?.pushSubscriptions || []).filter((s) => s.isActive !== false);

    if (subs.length === 0) {
      throw new AppError(
        'No subscribed mobile/browser devices found for your account yet. Click "Enable Phone Push Alerts" first.',
        400,
        'NO_PUSH_SUBSCRIPTIONS'
      );
    }

    await ensureVapidKeys();

    const payload = JSON.stringify({
      title: `${env.HOTEL_NAME} — Phone Push Ready`,
      body: `Live lock-screen alerts are active for ${staff.name}.`,
      url:
        staff.role === ROLES.ADMIN
          ? '/admin'
          : staff.role === ROLES.RECEPTION
          ? '/reception'
          : '/department',
      tag: 'test-push',
    });

    let delivered = 0;
    for (const sub of subs) {
      try {
        if (!env.isTest) {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            payload
          );
        }
        delivered++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await EmployeeModel.findByIdAndUpdate(staff.sub, {
            $pull: { pushSubscriptions: { endpoint: sub.endpoint } },
          });
        } else {
          logger.warn('Failed to deliver test web push notification', {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    return { delivered };
  });

/**
 * Dispatches real-time mobile phone notifications (Web Push + Telegram Bot)
 * whenever a guest service request is created or reassigned.
 * Uses EmployeeModel.pushSubscriptions + EmployeeModel/DepartmentModel telegramChatIds
 * directly so zero extra notification collections are needed.
 */
export const dispatchStaffMobileNotifications = async (
  requestDoc: IServiceRequestDocument
): Promise<void> =>
  runWithSystemRls(async () => {
    const targetRoute =
      requestDoc.department === 'reception' ? '/reception' : '/department';
    const deptTitle = requestDoc.department.replace(/_/g, ' ').toUpperCase();
    const isUrgent = requestDoc.priority === 'urgent';
    const title = isUrgent
      ? `URGENT ${deptTitle} — Room ${requestDoc.roomNumber}`
      : `New ${deptTitle} Request — Room ${requestDoc.roomNumber}`;
    const body = `${requestDoc.summaryText} (${requestDoc.guestName})`;

    const canQueryEmployees =
      mongoose.connection.readyState === 1 ||
      'mock' in (EmployeeModel.find as unknown as Record<string, unknown>);

    const [matchingStaff, deptDoc, botToken] = await Promise.all([
      canQueryEmployees
        ? EmployeeModel.find({
            isActive: true,
            $or: [
              { role: ROLES.ADMIN },
              { department: requestDoc.department },
              ...(requestDoc.department === 'reception' ? [{ role: ROLES.RECEPTION }] : []),
            ],
          }).select('+pushSubscriptions telegramChatId')
        : Promise.resolve([]),
      DepartmentModel.findOne({ code: requestDoc.department }).select('telegramChatId'),
      getResolvedTelegramBotToken(),
    ]);

    // 1. Web Push (Lock-screen notifications over HTTPS / PWA)
    try {
      const pushTargets: Array<{ staffId: string; sub: IEmployeePushSubscription }> = [];
      for (const emp of matchingStaff) {
        for (const sub of emp.pushSubscriptions || []) {
          if (sub.isActive !== false && sub.endpoint) {
            pushTargets.push({ staffId: String(emp._id), sub });
          }
        }
      }

      if (pushTargets.length > 0 && !env.isTest) {
        await ensureVapidKeys();
        const payload = JSON.stringify({
          title,
          body,
          url: targetRoute,
          tag: `req-${String(requestDoc._id)}`,
          requireInteraction: isUrgent,
        });

        await Promise.all(
          pushTargets.map(async ({ staffId, sub }) => {
            try {
              await webpush.sendNotification(
                { endpoint: sub.endpoint, keys: sub.keys },
                payload
              );
            } catch (err: unknown) {
              const statusCode = (err as { statusCode?: number })?.statusCode;
              if (statusCode === 404 || statusCode === 410) {
                await EmployeeModel.findByIdAndUpdate(staffId, {
                  $pull: { pushSubscriptions: { endpoint: sub.endpoint } },
                });
              }
            }
          })
        );
      }
    } catch (err) {
      logger.warn('Web push dispatch skipped/failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    // 2. Telegram Bot Alerts (Works immediately over both http:// local Wi-Fi and HTTPS)
    try {
      if (!botToken || env.isTest) return;

      const chatIds = new Set<string>();
      if (deptDoc?.telegramChatId?.trim()) {
        chatIds.add(deptDoc.telegramChatId.trim());
      }
      for (const emp of matchingStaff) {
        if (emp.telegramChatId?.trim()) {
          chatIds.add(emp.telegramChatId.trim());
        }
      }

      if (chatIds.size === 0) return;

      const portalUrl = resolveMobileAccessibleBaseUrl(env.FRONTEND_URL);
      const telegramText = [
        `${isUrgent ? '🚨 URGENT' : '🔔 NEW REQUEST'} — ${deptTitle}`,
        `Room: ${requestDoc.roomNumber} (${requestDoc.guestName})`,
        `Details: ${requestDoc.summaryText}`,
        `Open Queue: ${portalUrl}${targetRoute}`,
      ].join('\n');

      await Promise.all(
        Array.from(chatIds).map((chatId) =>
          sendRawTelegramMessage(botToken, chatId, telegramText).catch((err) => {
            logger.warn('Telegram send failed for chat', {
              chatId,
              error: err instanceof Error ? err.message : String(err),
            });
          })
        )
      );
    } catch (err) {
      logger.warn('Telegram dispatch skipped/failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
