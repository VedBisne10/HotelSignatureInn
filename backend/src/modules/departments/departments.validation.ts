import { z } from 'zod';
import { DEPARTMENT_LIST } from '../../constants';

export const departmentCodeParamsSchema = z.object({
  code: z.enum(DEPARTMENT_LIST as [string, ...string[]]),
});

export const updateDepartmentBodySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(4).max(300).optional(),
  contactExtension: z.string().trim().max(20).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateDepartmentInput = z.infer<typeof updateDepartmentBodySchema>;
