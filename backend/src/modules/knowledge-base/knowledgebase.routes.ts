import { Router } from 'express';
import { ROLES } from '../../constants';
import { authenticate, authenticateStaff } from '../../middleware/authenticate';
import { authorizeRoles } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import {
  createKnowledgeItemController,
  deleteKnowledgeItemController,
  listKnowledgeItemsController,
  updateKnowledgeItemController,
} from './knowledgebase.controller';
import {
  createKnowledgeItemBodySchema,
  knowledgeItemIdParamsSchema,
  listKnowledgeQuerySchema,
  updateKnowledgeItemBodySchema,
} from './knowledgebase.validation';

const knowledgeBaseRouter = Router();

// Both authenticated guests (e.g., quick menu lookup) and staff can read active KB items
knowledgeBaseRouter.get(
  '/',
  authenticate,
  validateRequest({ query: listKnowledgeQuerySchema }),
  listKnowledgeItemsController
);

knowledgeBaseRouter.post(
  '/',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({ body: createKnowledgeItemBodySchema }),
  createKnowledgeItemController
);

knowledgeBaseRouter.patch(
  '/:itemId',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION),
  validateRequest({
    params: knowledgeItemIdParamsSchema,
    body: updateKnowledgeItemBodySchema,
  }),
  updateKnowledgeItemController
);

knowledgeBaseRouter.delete(
  '/:itemId',
  authenticateStaff,
  authorizeRoles(ROLES.ADMIN),
  validateRequest({ params: knowledgeItemIdParamsSchema }),
  deleteKnowledgeItemController
);

export default knowledgeBaseRouter;
