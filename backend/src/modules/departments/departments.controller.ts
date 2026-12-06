import { Request, Response } from 'express';
import { DepartmentCode } from '../../constants';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { listDepartments, updateDepartmentByCode } from './departments.service';

export const listDepartmentsController = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === 'true';
  const departments = await listDepartments(includeInactive);
  return sendSuccess(res, departments, 'Departments retrieved');
});

export const updateDepartmentController = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateDepartmentByCode(
    req.params.code as DepartmentCode,
    req.body
  );
  return sendSuccess(res, updated, 'Department updated');
});
