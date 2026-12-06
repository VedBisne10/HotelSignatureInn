import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  getStayQrCodesController,
  regenerateQrCodeController,
  revokeQrCodeController,
} from './qrcodes.controller';
import { qrIdParamsSchema, qrStayParamsSchema } from './qrcodes.validation';

const qrCodesRouter = Router();

qrCodesRouter.use(
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION)
);

qrCodesRouter.get(
  '/stay/:stayId',
  validateRequest({ params: qrStayParamsSchema }),
  getStayQrCodesController
);

qrCodesRouter.post(
  '/:qrId/regenerate',
  validateRequest({ params: qrIdParamsSchema }),
  regenerateQrCodeController
);

qrCodesRouter.patch(
  '/:qrId/revoke',
  validateRequest({ params: qrIdParamsSchema }),
  revokeQrCodeController
);

export default qrCodesRouter;
