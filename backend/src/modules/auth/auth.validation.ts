import { z } from 'zod';

export const staffLoginBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const qrTokenParamsSchema = z.object({
  qrToken: z.string().trim().min(12, 'Invalid QR token format').max(128),
});

export const guestVerifyBodySchema = z.object({
  qrToken: z.string().trim().min(12, 'Invalid QR token').max(128),
  roomNumber: z.string().trim().min(1, 'Room number is required').max(20),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
});

export type StaffLoginInput = z.infer<typeof staffLoginBodySchema>;
export type GuestVerifyInput = z.infer<typeof guestVerifyBodySchema>;
