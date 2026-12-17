import { z } from 'zod';
import { ROLES } from '../../constants';
import { departmentCodeSchema } from '../departments/departments.validation';

export const createEmployeeBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z.enum([ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF]),
    department: departmentCodeSchema.optional(),
    phone: z.string().trim().max(30).optional(),
  })
  .refine(
    (data) => data.role !== ROLES.DEPARTMENT_STAFF || Boolean(data.department),
    {
      message: 'Department is required when role is department_staff',
      path: ['department'],
    }
  );

export const updateEmployeeBodySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum([ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF]).optional(),
  department: departmentCodeSchema.optional(),
  phone: z.string().trim().max(30).optional(),
  telegramChatId: z.string().trim().max(64).optional(),
  password: z.string().min(8).max(128).optional(),
  isActive: z.boolean().optional(),
});

export const employeeIdParamsSchema = z.object({
  employeeId: z.string().trim().min(1),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeBodySchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeBodySchema>;
