import { z } from 'zod';

export const updateHotelProfileBodySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().max(120).optional(),
  wifiSsid: z.string().trim().max(80).optional(),
  wifiPassword: z.string().trim().max(80).optional(),
  checkInTime: z.string().trim().max(16).optional(),
  checkOutTime: z.string().trim().max(16).optional(),
  defaultCurrency: z.string().trim().max(8).optional(),
});

export type UpdateHotelProfileInput = z.infer<typeof updateHotelProfileBodySchema>;
