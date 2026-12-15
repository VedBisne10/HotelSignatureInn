import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import {
  authRateLimiter,
  loginBruteForceLimiter,
  registrationRateLimiter,
} from '../../middleware/rateLimiter';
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
  registrationRateLimiter,
  validateRequest({ body: staffRegisterBodySchema }),
  staffRegisterController
);

authRouter.post(
  '/staff/login',
  loginBruteForceLimiter,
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
  loginBruteForceLimiter,
  validateRequest({ body: guestVerifyBodySchema }),
  verifyGuestQrController
);

authRouter.get('/me', authenticate, getMeController);

export default authRouter;
