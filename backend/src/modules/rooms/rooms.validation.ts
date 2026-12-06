import { z } from 'zod';

export const createRoomBodySchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  floor: z.coerce.number().int().min(0).max(200),
  roomType: z.enum(['standard', 'deluxe', 'suite', 'executive']).default('standard'),
  capacity: z.coerce.number().int().min(1).max(20).default(2),
  status: z.enum(['available', 'occupied', 'maintenance']).default('available'),
  notes: z.string().trim().max(300).optional(),
});

export const updateRoomBodySchema = createRoomBodySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const roomIdParamsSchema = z.object({
  roomId: z.string().trim().min(1),
});

export type CreateRoomInput = z.infer<typeof createRoomBodySchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomBodySchema>;
