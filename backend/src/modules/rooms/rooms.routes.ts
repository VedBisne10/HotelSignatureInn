import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  createRoomController,
  listRoomsController,
  updateRoomController,
} from './rooms.controller';
import {
  createRoomBodySchema,
  roomIdParamsSchema,
  updateRoomBodySchema,
} from './rooms.validation';

const roomsRouter = Router();

roomsRouter.use(authenticateStaff);

roomsRouter.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  listRoomsController
);

roomsRouter.post(
  '/',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: createRoomBodySchema }),
  createRoomController
);

roomsRouter.patch(
  '/:roomId',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({ params: roomIdParamsSchema, body: updateRoomBodySchema }),
  updateRoomController
);

export default roomsRouter;
