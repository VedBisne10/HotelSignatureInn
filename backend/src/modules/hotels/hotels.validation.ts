import { z } from 'zod';

export const updateHotelProfileBodySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.union([z.string().trim().email().max(120), z.literal('')]).optional(),
  wifiSsid: z.string().trim().max(80).optional(),
  wifiPassword: z.string().trim().max(80).optional(),
  aboutDescription: z.string().trim().max(3000).optional(),
  checkInTime: z.string().trim().max(16).optional(),
  checkOutTime: z.string().trim().max(16).optional(),
  defaultCurrency: z.string().trim().max(8).optional(),
});

export const createMenuImageBodySchema = z.object({
  title: z.string().trim().max(120).optional(),
  imageDataUrl: z
    .string()
    .trim()
    .max(7_500_000, 'Menu image is too large (maximum 5.5 MB per image).')
    .regex(
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      'Invalid image format. Please upload a JPG, PNG, or WEBP image.'
    ),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const menuImageIdParamsSchema = z.object({
  imageId: z.string().trim().min(1),
});

export const createHotelTimingBodySchema = z.object({
  activity: z.string().trim().min(1, 'Activity is required').max(120),
  fromTime: z.string().trim().min(1, 'From time is required').max(32),
  toTime: z.string().trim().min(1, 'To time is required').max(32),
  details: z.string().trim().max(500).optional().default(''),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const updateHotelTimingBodySchema = createHotelTimingBodySchema.partial();

export const hotelTimingIdParamsSchema = z.object({
  timingId: z.string().trim().min(1),
});

export type UpdateHotelProfileInput = z.infer<typeof updateHotelProfileBodySchema>;
export type CreateMenuImageInput = z.infer<typeof createMenuImageBodySchema>;
export type CreateHotelTimingInput = z.infer<typeof createHotelTimingBodySchema>;
export type UpdateHotelTimingInput = z.infer<typeof updateHotelTimingBodySchema>;
