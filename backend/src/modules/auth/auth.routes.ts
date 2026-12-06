import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import {
  getMeController,
  inspectGuestQrController,
  staffLoginController,
  staffRegisterController,
  verifyGuestQrController,
} from './auth.controller';
import {
  guestVerifyBodySchema,
  qrTokenParamsSchema,
  staffLoginBodySchema,
  staffRegisterBodySchema,
} from './auth.validation';

const authRouter = Router();

authRouter.post(
  '/staff/register',
  authRateLimiter,
  validateRequest({ body: staffRegisterBodySchema }),
  staffRegisterController
);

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
