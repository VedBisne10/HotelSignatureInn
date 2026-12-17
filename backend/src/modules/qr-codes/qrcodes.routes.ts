import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  getRoomQrCodeController,
  getStayQrCodesController,
  listRoomQrCodesController,
  regenerateQrCodeController,
  regenerateRoomQrCodeController,
  revokeQrCodeController,
} from './qrcodes.controller';
import {
  qrIdParamsSchema,
  qrRoomNumberParamsSchema,
  qrStayParamsSchema,
} from './qrcodes.validation';

const qrCodesRouter = Router();

qrCodesRouter.use(
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION)
);

qrCodesRouter.get('/rooms', listRoomQrCodesController);

qrCodesRouter.get(
  '/room/:roomNumber',
  validateRequest({ params: qrRoomNumberParamsSchema }),
  getRoomQrCodeController
);

qrCodesRouter.post(
  '/room/:roomNumber/regenerate',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: qrRoomNumberParamsSchema }),
  regenerateRoomQrCodeController
);

qrCodesRouter.get(
  '/stay/:stayId',
  validateRequest({ params: qrStayParamsSchema }),
  getStayQrCodesController
);

qrCodesRouter.post(
  '/:qrId/regenerate',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: qrIdParamsSchema }),
  regenerateQrCodeController
);

qrCodesRouter.patch(
  '/:qrId/revoke',
  validateRequest({ params: qrIdParamsSchema }),
  revokeQrCodeController
);

export default qrCodesRouter;
