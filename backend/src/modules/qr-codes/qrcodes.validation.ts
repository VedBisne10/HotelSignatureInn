import { z } from 'zod';

export const qrIdParamsSchema = z.object({
  qrId: z.string().trim().min(1),
});

export const qrStayParamsSchema = z.object({
  stayId: z.string().trim().min(1),
});

export const qrRoomNumberParamsSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
});
