import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticate } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { getHotelProfileController, updateHotelProfileController } from './hotels.controller';
import { updateHotelProfileBodySchema } from './hotels.validation';

const hotelsRouter = Router();

hotelsRouter.get('/profile', authenticate, getHotelProfileController);

hotelsRouter.patch(
  '/profile',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: updateHotelProfileBodySchema }),
  updateHotelProfileController
);

export default hotelsRouter;
