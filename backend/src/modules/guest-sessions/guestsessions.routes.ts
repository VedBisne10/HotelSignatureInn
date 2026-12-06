import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  addGuestMemberController,
  checkInStayController,
  checkOutStayController,
  getStayByIdController,
  listStaysController,
} from './guestsessions.controller';
import {
  checkInBodySchema,
  guestMemberInputSchema,
  listStaysQuerySchema,
  stayIdParamsSchema,
} from './guestsessions.validation';

const guestSessionsRouter = Router();

guestSessionsRouter.use(
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION)
);

guestSessionsRouter.get(
  '/',
  validateRequest({ query: listStaysQuerySchema }),
  listStaysController
);

guestSessionsRouter.post(
  '/check-in',
  validateRequest({ body: checkInBodySchema }),
  checkInStayController
);

guestSessionsRouter.get(
  '/:stayId',
  validateRequest({ params: stayIdParamsSchema }),
  getStayByIdController
);

guestSessionsRouter.post(
  '/:stayId/guests',
  validateRequest({ params: stayIdParamsSchema, body: guestMemberInputSchema }),
  addGuestMemberController
);

guestSessionsRouter.post(
  '/:stayId/check-out',
  validateRequest({ params: stayIdParamsSchema }),
  checkOutStayController
);

export default guestSessionsRouter;
