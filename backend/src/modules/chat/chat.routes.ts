import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticateGuest, authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { aiChatRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import {
  getGuestChatHistoryController,
  getStayTranscriptController,
  sendGuestChatMessageController,
} from './chat.controller';
import { sendChatMessageBodySchema, stayChatParamsSchema } from './chat.validation';

const chatRouter = Router();

chatRouter.get('/history', authenticateGuest, getGuestChatHistoryController);

chatRouter.post(
  '/message',
  authenticateGuest,
  aiChatRateLimiter,
  validateRequest({ body: sendChatMessageBodySchema }),
  sendGuestChatMessageController
);

chatRouter.get(
  '/stay/:stayId',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({ params: stayChatParamsSchema }),
  getStayTranscriptController
);

export default chatRouter;
