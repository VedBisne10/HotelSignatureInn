import { z } from 'zod';
import { REQUEST_PRIORITY, REQUEST_STATUS } from '../../constants';
import { departmentCodeSchema } from '../departments/departments.validation';

export const listRequestsQuerySchema = z.object({
  department: departmentCodeSchema.optional(),
  status: z.enum(Object.values(REQUEST_STATUS) as [string, ...string[]]).optional(),
  roomNumber: z.string().trim().max(20).optional(),
  isFallbackToReception: z.enum(['true', 'false']).optional(),
});

export const createManualRequestBodySchema = z.object({
  stayId: z.string().trim().min(1),
  roomNumber: z.string().trim().min(1).max(20),
  guestName: z.string().trim().min(1).max(160),
  department: departmentCodeSchema,
  summaryText: z.string().trim().min(3).max(600),
  originalGuestText: z.string().trim().min(1).max(1500).optional(),
  detectedLanguage: z.string().trim().max(16).optional().default('en'),
  priority: z
    .enum(Object.values(REQUEST_PRIORITY) as [string, ...string[]])
    .optional()
    .default(REQUEST_PRIORITY.NORMAL),
});

export const updateRequestStatusBodySchema = z.object({
  status: z.enum([
    REQUEST_STATUS.PENDING,
    REQUEST_STATUS.IN_PROGRESS,
    REQUEST_STATUS.COMPLETED,
    REQUEST_STATUS.CANCELLED,
  ]),
  etaMinutes: z.coerce.number().int().min(1).max(240).optional(),
  staffNote: z.string().trim().max(240).optional(),
});

export const reassignRequestBodySchema = z.object({
  department: departmentCodeSchema,
  priority: z
    .enum(Object.values(REQUEST_PRIORITY) as [string, ...string[]])
    .optional(),
});

export const requestIdParamsSchema = z.object({
  requestId: z.string().trim().min(1),
});

export const clearRequestsQuerySchema = z.object({
  scope: z.enum(['completed', 'all']).optional().default('completed'),
  department: departmentCodeSchema.optional(),
});

export type CreateManualRequestInput = z.infer<typeof createManualRequestBodySchema>;
export type UpdateRequestStatusInput = z.infer<typeof updateRequestStatusBodySchema>;
export type ReassignRequestInput = z.infer<typeof reassignRequestBodySchema>;
