import { Request, Response } from 'express';
import { DepartmentCode, ROLES } from '../../constants';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { verifyAuthToken } from '../../utils/generateToken';
import {
  createDepartment,
  deleteDepartmentByCode,
  listDepartments,
  updateDepartmentByCode,
} from './departments.service';

const isCallerVerifiedAdmin = (req: Request): boolean => {
  if (req.staff?.role === ROLES.ADMIN) return true;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  try {
    const decoded = verifyAuthToken(authHeader.slice('Bearer '.length).trim());
    return decoded.tokenType === 'staff' && decoded.role === ROLES.ADMIN;
  } catch {
    return false;
  }
};

export const listDepartmentsController = asyncHandler(async (req: Request, res: Response) => {
  // Only verified Administrators may inspect inactive departments
  const includeInactive = req.query.includeInactive === 'true' && isCallerVerifiedAdmin(req);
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
