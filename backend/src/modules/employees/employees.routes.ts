import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  createEmployeeController,
  listEmployeesController,
  updateEmployeeController,
} from './employees.controller';
import {
  createEmployeeBodySchema,
  employeeIdParamsSchema,
  updateEmployeeBodySchema,
} from './employees.validation';

const employeesRouter = Router();

employeesRouter.use(authenticateStaff);

employeesRouter.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  listEmployeesController
);

employeesRouter.post(
  '/',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: createEmployeeBodySchema }),
  createEmployeeController
);

employeesRouter.patch(
  '/:employeeId',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({
    params: employeeIdParamsSchema,
    body: updateEmployeeBodySchema,
  }),
  updateEmployeeController
);

export default employeesRouter;
