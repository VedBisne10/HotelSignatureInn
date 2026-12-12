import { z } from 'zod';
import { DEPARTMENT_LIST, REQUEST_PRIORITY } from '../../constants';

export const rawAiDecisionSchema = z.object({
  replyToGuest: z.string().trim().min(1),
  detectedLanguage: z.string().trim().min(2).max(16).default('en'),
  intent: z.enum([
    'info_query',
    'order_confirmation_pending',
    'service_request',
    'unclear_or_escalation',
  ]),
  confidence: z.coerce.number().min(0).max(1).default(0.8),
  department: z
    .enum(DEPARTMENT_LIST as [string, ...string[]])
    .nullable()
    .optional()
    .default(null),
  priority: z
    .enum(['low', 'normal', 'high', 'urgent'])
    .optional()
    .default(REQUEST_PRIORITY.NORMAL),
  formattedRequest: z.string().trim().nullable().optional().default(null),
});

export const aiPreviewRoutingBodySchema = z.object({
  guestMessage: z.string().trim().min(1).max(1000),
  roomNumber: z.string().trim().min(1).max(20).optional().default('101'),
  guestFirstName: z.string().trim().min(1).max(80).optional().default('John'),
  guestLastName: z.string().trim().min(1).max(80).optional().default('Winston'),
});

export type AiPreviewRoutingInput = z.infer<typeof aiPreviewRoutingBodySchema>;
