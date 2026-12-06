import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  listDepartmentsController,
  updateDepartmentController,
} from './departments.controller';
import {
  departmentCodeParamsSchema,
  updateDepartmentBodySchema,
} from './departments.validation';

const departmentsRouter = Router();

departmentsRouter.use(authenticateStaff);

departmentsRouter.get('/', listDepartmentsController);

departmentsRouter.patch(
  '/:code',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({
    params: departmentCodeParamsSchema,
    body: updateDepartmentBodySchema,
  }),
  updateDepartmentController
);

export default departmentsRouter;
