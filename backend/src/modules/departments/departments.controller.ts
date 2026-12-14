import { Request, Response } from 'express';
import { DepartmentCode } from '../../constants';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  createDepartment,
  deleteDepartmentByCode,
  listDepartments,
  updateDepartmentByCode,
} from './departments.service';

export const listDepartmentsController = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === 'true';
  const departments = await listDepartments(includeInactive);
  return sendSuccess(res, departments, 'Departments retrieved');
});

export const createDepartmentController = asyncHandler(async (req: Request, res: Response) => {
  const created = await createDepartment(req.body);
  return sendSuccess(res, created, 'Department created', 201);
});

export const updateDepartmentController = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateDepartmentByCode(
    req.params.code as DepartmentCode,
    req.body
  );
  return sendSuccess(res, updated, 'Department updated');
});

export const deleteDepartmentController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteDepartmentByCode(req.params.code as DepartmentCode);
  return sendSuccess(res, result, 'Department deleted');
});
