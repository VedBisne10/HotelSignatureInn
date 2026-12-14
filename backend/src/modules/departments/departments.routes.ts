import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  createDepartmentController,
  deleteDepartmentController,
  listDepartmentsController,
  updateDepartmentController,
} from './departments.controller';
import {
  createDepartmentBodySchema,
  departmentCodeParamsSchema,
  updateDepartmentBodySchema,
} from './departments.validation';

const departmentsRouter = Router();

// Public read so Staff Sign-Up (/login?mode=register) and dashboards load live hotel departments
departmentsRouter.get('/', listDepartmentsController);

departmentsRouter.post(
  '/',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: createDepartmentBodySchema }),
  createDepartmentController
);

departmentsRouter.patch(
  '/:code',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({
    params: departmentCodeParamsSchema,
    body: updateDepartmentBodySchema,
  }),
  updateDepartmentController
);

departmentsRouter.delete(
  '/:code',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: departmentCodeParamsSchema }),
  deleteDepartmentController
);

export default departmentsRouter;
