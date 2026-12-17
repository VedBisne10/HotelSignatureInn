import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import {
  getDatabaseStorageStatsController,
  getOperationsOverviewController,
} from './analytics.controller';

const analyticsRouter = Router();

analyticsRouter.get(
  '/overview',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  getOperationsOverviewController
);

analyticsRouter.get(
  '/storage',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  getDatabaseStorageStatsController
);

export default analyticsRouter;
