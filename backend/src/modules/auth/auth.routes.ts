import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import {
  getMeController,
  inspectGuestQrController,
  staffLoginController,
  verifyGuestQrController,
} from './auth.controller';
import {
  guestVerifyBodySchema,
  qrTokenParamsSchema,
  staffLoginBodySchema,
} from './auth.validation';

const authRouter = Router();

authRouter.post(
  '/staff/login',
  authRateLimiter,
  validateRequest({ body: staffLoginBodySchema }),
  staffLoginController
);

authRouter.get(
  '/guest/qr/:qrToken',
  authRateLimiter,
  validateRequest({ params: qrTokenParamsSchema }),
  inspectGuestQrController
);

authRouter.post(
  '/guest/verify',
  authRateLimiter,
  validateRequest({ body: guestVerifyBodySchema }),
  verifyGuestQrController
);

authRouter.get('/me', authenticate, getMeController);

export default authRouter;
