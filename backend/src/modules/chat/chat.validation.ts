import { z } from 'zod';

export const sendChatMessageBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(1000, 'Message cannot exceed 1000 characters'),
});

export const stayChatParamsSchema = z.object({
  stayId: z.string().trim().min(1),
});

export const chatMessageIdParamsSchema = z.object({
  messageId: z.string().trim().min(1),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageBodySchema>;
