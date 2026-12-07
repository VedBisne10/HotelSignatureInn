import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateGuest, authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  clearRequestsController,
  createManualRequestController,
  deleteRequestController,
  listGuestOwnRequestsController,
  listStaffRequestsController,
  reassignRequestController,
  updateRequestStatusController,
} from './requests.controller';
import {
  clearRequestsQuerySchema,
  createManualRequestBodySchema,
  listRequestsQuerySchema,
  reassignRequestBodySchema,
  requestIdParamsSchema,
  updateRequestStatusBodySchema,
} from './requests.validation';

const requestsRouter = Router();

requestsRouter.get('/my-stay', authenticateGuest, listGuestOwnRequestsController);

requestsRouter.get(
  '/',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF),
  validateRequest({ query: listRequestsQuerySchema }),
  listStaffRequestsController
);

requestsRouter.post(
  '/',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({ body: createManualRequestBodySchema }),
  createManualRequestController
);

// Bulk clear must mount prior to /:requestId
requestsRouter.delete(
  '/clear',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ query: clearRequestsQuerySchema }),
  clearRequestsController
);

requestsRouter.delete(
  '/:requestId',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: requestIdParamsSchema }),
  deleteRequestController
);

requestsRouter.patch(
  '/:requestId/status',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF),
  validateRequest({
    params: requestIdParamsSchema,
    body: updateRequestStatusBodySchema,
  }),
  updateRequestStatusController
);

requestsRouter.patch(
  '/:requestId/reassign',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({
    params: requestIdParamsSchema,
    body: reassignRequestBodySchema,
  }),
  reassignRequestController
);

export default requestsRouter;
