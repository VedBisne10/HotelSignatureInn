import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticate } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { heavyUploadRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import {
  createHotelTimingController,
  createMenuImageController,
  deleteHotelTimingController,
  deleteMenuImageController,
  getHotelProfileController,
  listHotelTimingsController,
  listMenuImagesController,
  updateHotelProfileController,
  updateHotelTimingController,
} from './hotels.controller';
import {
  createHotelTimingBodySchema,
  createMenuImageBodySchema,
  hotelTimingIdParamsSchema,
  menuImageIdParamsSchema,
  updateHotelProfileBodySchema,
  updateHotelTimingBodySchema,
} from './hotels.validation';

const hotelsRouter = Router();

hotelsRouter.get('/profile', authenticate, getHotelProfileController);

hotelsRouter.patch(
  '/profile',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: updateHotelProfileBodySchema }),
  updateHotelProfileController
);

// Menu Images (viewable by checked-in guests & staff; upload/delete restricted to Admin)
hotelsRouter.get('/menu-images', authenticate, listMenuImagesController);

hotelsRouter.post(
  '/menu-images',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  heavyUploadRateLimiter,
  validateRequest({ body: createMenuImageBodySchema }),
  createMenuImageController
);

hotelsRouter.delete(
  '/menu-images/:imageId',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: menuImageIdParamsSchema }),
  deleteMenuImageController
);

// Structured Hotel Timings (viewable by checked-in guests & staff; managed strictly by Admin)
hotelsRouter.get('/timings', authenticate, listHotelTimingsController);

hotelsRouter.post(
  '/timings',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: createHotelTimingBodySchema }),
  createHotelTimingController
);

hotelsRouter.patch(
  '/timings/:timingId',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({
    params: hotelTimingIdParamsSchema,
    body: updateHotelTimingBodySchema,
  }),
  updateHotelTimingController
);

hotelsRouter.delete(
  '/timings/:timingId',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: hotelTimingIdParamsSchema }),
  deleteHotelTimingController
);

export default hotelsRouter;
