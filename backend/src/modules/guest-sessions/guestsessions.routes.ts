import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  addGuestMemberController,
  checkInStayController,
  checkOutStayController,
  extendStayController,
  getStayByIdController,
  listStaysController,
  transferStayRoomController,
} from './guestsessions.controller';
import {
  checkInBodySchema,
  extendStayBodySchema,
  guestMemberInputSchema,
  listStaysQuerySchema,
  stayIdParamsSchema,
  transferRoomBodySchema,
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

guestSessionsRouter.patch(
  '/:stayId/extend',
  validateRequest({ params: stayIdParamsSchema, body: extendStayBodySchema }),
  extendStayController
);

guestSessionsRouter.post(
  '/:stayId/transfer-room',
  validateRequest({ params: stayIdParamsSchema, body: transferRoomBodySchema }),
  transferStayRoomController
);

guestSessionsRouter.post(
  '/:stayId/check-out',
  validateRequest({ params: stayIdParamsSchema }),
  checkOutStayController
);

export default guestSessionsRouter;
