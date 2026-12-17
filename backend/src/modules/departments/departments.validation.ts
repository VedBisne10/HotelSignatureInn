import { z } from 'zod';
import { DEPARTMENT_CODE_REGEX } from '../../constants';

export const departmentCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    DEPARTMENT_CODE_REGEX,
    'Department code must be 2-40 lowercase letters, numbers, hyphens, or underscores'
  );

export const departmentCodeParamsSchema = z.object({
  code: departmentCodeSchema,
});

export const createDepartmentBodySchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(80),
  code: departmentCodeSchema.optional(),
  description: z.string().trim().max(300).optional().default(''),
  contactExtension: z.string().trim().max(20).optional(),
  telegramChatId: z.string().trim().max(64).optional(),
});

export const updateDepartmentBodySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  contactExtension: z.string().trim().max(20).optional(),
  telegramChatId: z.string().trim().max(64).optional(),
  isActive: z.boolean().optional(),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentBodySchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentBodySchema>;
