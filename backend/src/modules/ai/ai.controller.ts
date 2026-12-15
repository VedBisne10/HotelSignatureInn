import { Request, Response, Router } from 'express';
import { env } from '../../config/env';
import { ROLES } from '../../constants';
import { authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { aiChatRateLimiter } from '../../middleware/rateLimiter';
import { validateRequest } from '../../middleware/validateRequest';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { getFormattedKnowledgeContextForAI } from '../knowledge-base/knowledgebase.service';
import { processGuestChatTurn } from './ai.service';
import { aiPreviewRoutingBodySchema } from './ai.validation';

export const previewAiRoutingController = asyncHandler(async (req: Request, res: Response) => {
  const { guestMessage, roomNumber, guestFirstName, guestLastName } = req.body;
  const knowledgeContext = await getFormattedKnowledgeContextForAI();

  const decision = await processGuestChatTurn({
    hotelName: env.HOTEL_NAME,
    roomNumber,
    guestFirstName,
    guestLastName,
    knowledgeContext,
    recentMessages: [],
    guestMessage,
  });

  return sendSuccess(res, decision, 'AI routing preview generated');
});

export const aiRouter = Router();

aiRouter.post(
  '/preview',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  aiChatRateLimiter,
  validateRequest({ body: aiPreviewRoutingBodySchema }),
  previewAiRoutingController
);
