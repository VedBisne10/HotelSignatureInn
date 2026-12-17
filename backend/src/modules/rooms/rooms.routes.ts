import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  clearRoomLayoutController,
  createRoomController,
  deleteRoomController,
  getRoomLayoutController,
  listRoomsController,
  saveRoomLayoutController,
  updateRoomController,
} from './rooms.controller';
import {
  createRoomBodySchema,
  roomIdParamsSchema,
  saveRoomLayoutBodySchema,
  updateRoomBodySchema,
} from './rooms.validation';

const roomsRouter = Router();

roomsRouter.use(authenticateStaff);

roomsRouter.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  listRoomsController
);

roomsRouter.get(
  '/layout',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  getRoomLayoutController
);

roomsRouter.put(
  '/layout',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: saveRoomLayoutBodySchema }),
  saveRoomLayoutController
);

roomsRouter.delete(
  '/layout',
  authorizeRoles(ROLES.ADMIN),
  clearRoomLayoutController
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

roomsRouter.delete(
  '/:roomId',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: roomIdParamsSchema }),
  deleteRoomController
);

export default roomsRouter;
