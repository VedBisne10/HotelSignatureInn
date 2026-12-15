import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  createEmployee,
  getEmployeeById,
  listEmployees,
  updateEmployee,
} from './employees.service';

export const getOwnEmployeeProfileController = asyncHandler(
  async (req: Request, res: Response) => {
    const profile = await getEmployeeById(String(req.staff?.sub));
    return sendSuccess(res, profile, 'Own staff profile retrieved');
  }
);

export const listEmployeesController = asyncHandler(async (req: Request, res: Response) => {
  const role = typeof req.query.role === 'string' ? req.query.role : undefined;
  const department =
    typeof req.query.department === 'string' ? req.query.department : undefined;
  const includeInactive = req.query.includeInactive === 'true';

  const staff = await listEmployees({ role, department, includeInactive });
  return sendSuccess(res, staff, 'Staff members retrieved');
});

export const createEmployeeController = asyncHandler(async (req: Request, res: Response) => {
  const created = await createEmployee(req.body);
  return sendSuccess(res, created, 'Staff account created', 201);
});

export const updateEmployeeController = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateEmployee(
    String(req.params.employeeId),
    req.body,
    req.staff?.sub
  );
  return sendSuccess(res, updated, 'Staff account updated');
});
