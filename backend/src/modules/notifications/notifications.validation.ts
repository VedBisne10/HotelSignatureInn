import { z } from 'zod';
import { departmentCodeSchema } from '../departments/departments.validation';

export const subscribePushBodySchema = z.object({
  endpoint: z.string().trim().url('Valid push endpoint URL is required').max(1000),
  keys: z.object({
    p256dh: z.string().trim().min(1).max(300),
    auth: z.string().trim().min(1).max(200),
  }),
  userAgent: z.string().trim().max(300).optional(),
});

export const unsubscribePushBodySchema = z.object({
  endpoint: z.string().trim().url().max(1000).optional(),
});

export const saveTelegramBotBodySchema = z.object({
  botToken: z.string().trim().max(120),
});

export const updateMyTelegramBodySchema = z.object({
  telegramChatId: z.string().trim().max(64),
});

export const updateDeptTelegramBodySchema = z.object({
  departmentCode: departmentCodeSchema,
  telegramChatId: z.string().trim().max(64),
});

export const testTelegramBodySchema = z.object({
  chatId: z.string().trim().max(64).optional(),
});

export type SubscribePushInput = z.infer<typeof subscribePushBodySchema>;
export type UnsubscribePushInput = z.infer<typeof unsubscribePushBodySchema>;
export type SaveTelegramBotInput = z.infer<typeof saveTelegramBotBodySchema>;
export type UpdateMyTelegramInput = z.infer<typeof updateMyTelegramBodySchema>;
export type UpdateDeptTelegramInput = z.infer<typeof updateDeptTelegramBodySchema>;
export type TestTelegramInput = z.infer<typeof testTelegramBodySchema>;
