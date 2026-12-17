import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  discoverTelegramChatsController,
  getNotificationConfigController,
  saveTelegramBotController,
  subscribePushController,
  testPushController,
  testTelegramController,
  unsubscribePushController,
  updateDepartmentTelegramController,
  updateMyTelegramController,
} from './notifications.controller';
import {
  saveTelegramBotBodySchema,
  subscribePushBodySchema,
  testTelegramBodySchema,
  unsubscribePushBodySchema,
  updateDeptTelegramBodySchema,
  updateMyTelegramBodySchema,
} from './notifications.validation';

const notificationsRouter = Router();

notificationsRouter.use(authenticateStaff);

notificationsRouter.get('/config', getNotificationConfigController);

notificationsRouter.post(
  '/push/subscribe',
  validateRequest({ body: subscribePushBodySchema }),
  subscribePushController
);

notificationsRouter.delete(
  '/push/unsubscribe',
  validateRequest({ body: unsubscribePushBodySchema }),
  unsubscribePushController
);

notificationsRouter.post('/push/test', testPushController);

notificationsRouter.put(
  '/telegram/me',
  validateRequest({ body: updateMyTelegramBodySchema }),
  updateMyTelegramController
);

notificationsRouter.put(
  '/telegram/bot',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: saveTelegramBotBodySchema }),
  saveTelegramBotController
);

notificationsRouter.put(
  '/telegram/department',
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ body: updateDeptTelegramBodySchema }),
  updateDepartmentTelegramController
);

notificationsRouter.get(
  '/telegram/discover-chats',
  authorizeRoles(ROLES.ADMIN),
  discoverTelegramChatsController
);

notificationsRouter.post(
  '/telegram/test',
  validateRequest({ body: testTelegramBodySchema }),
  testTelegramController
);

export default notificationsRouter;
