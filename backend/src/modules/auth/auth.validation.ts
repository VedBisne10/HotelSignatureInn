import { z } from 'zod';
import { ROLES } from '../../constants';
import { departmentCodeSchema } from '../departments/departments.validation';

export const staffLoginBodySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const staffRegisterBodySchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Please provide a valid email address').max(150),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z
      .enum([ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF])
      .default(ROLES.DEPARTMENT_STAFF),
    department: departmentCodeSchema.optional(),
    phone: z.string().trim().max(30).optional(),
    registrationCode: z.string().trim().max(128).optional(),
  })
  .refine(
    (data) => data.role !== ROLES.DEPARTMENT_STAFF || Boolean(data.department),
    {
      message: 'Department is required when creating a Department Staff account',
      path: ['department'],
    }
  );

export const qrTokenParamsSchema = z.object({
  qrToken: z.string().trim().min(12, 'Invalid QR token format').max(128),
});

export const guestVerifyBodySchema = z.object({
  qrToken: z.string().trim().min(12, 'Invalid QR token').max(128),
  roomNumber: z.string().trim().min(1, 'Room number is required').max(20).optional(),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
});

export type StaffLoginInput = z.infer<typeof staffLoginBodySchema>;
export type StaffRegisterInput = z.infer<typeof staffRegisterBodySchema>;
export type GuestVerifyInput = z.infer<typeof guestVerifyBodySchema>;
