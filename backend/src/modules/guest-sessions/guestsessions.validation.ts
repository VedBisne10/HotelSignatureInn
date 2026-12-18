import { z } from 'zod';

export const guestMemberInputSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email().max(150).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional(),
  isPrimary: z.boolean().optional().default(false),
  preferredLanguage: z.string().trim().min(2).max(16).optional().default('en'),
});

export const checkInBodySchema = z
  .object({
    roomNumber: z.string().trim().min(1, 'Room number is required').max(20),
    expectedCheckOutAt: z.coerce.date(),
    guests: z
      .array(guestMemberInputSchema)
      .min(1, 'At least one guest member must be registered')
      .max(12, 'Maximum 12 guests per room stay'),
    specialNotes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.expectedCheckOutAt.getTime() > Date.now(), {
    message: 'Expected check-out date/time must be in the future',
    path: ['expectedCheckOutAt'],
  });

export const stayIdParamsSchema = z.object({
  stayId: z.string().trim().min(1),
});

export const listStaysQuerySchema = z.object({
  status: z.enum(['active', 'checked_out']).optional(),
  roomNumber: z.string().trim().max(20).optional(),
});

export const extendStayBodySchema = z.object({
  additionalNights: z.coerce.number().int().min(1).max(60),
});

export const transferRoomBodySchema = z.object({
  targetRoomNumber: z.string().trim().min(1, 'Target room number is required').max(20),
});

export type CheckInInput = z.infer<typeof checkInBodySchema>;
export type GuestMemberInput = z.infer<typeof guestMemberInputSchema>;
export type ExtendStayInput = z.infer<typeof extendStayBodySchema>;
export type TransferRoomInput = z.infer<typeof transferRoomBodySchema>;
