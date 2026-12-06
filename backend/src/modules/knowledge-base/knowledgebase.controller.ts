import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  createKnowledgeItem,
  deleteKnowledgeItem,
  listKnowledgeItems,
  updateKnowledgeItem,
} from './knowledgebase.service';
import { KnowledgeCategory } from './knowledgebase.types';

export const listKnowledgeItemsController = asyncHandler(async (req: Request, res: Response) => {
  const category = req.query.category as KnowledgeCategory | undefined;
  // Guests may never view inactive entries
  const isStaff = req.auth?.tokenType === 'staff';
  const includeInactive = isStaff && req.query.includeInactive === 'true';

  const items = await listKnowledgeItems({ category, includeInactive });
  return sendSuccess(res, items, 'Knowledge base items retrieved');
});

export const createKnowledgeItemController = asyncHandler(async (req: Request, res: Response) => {
  const item = await createKnowledgeItem(req.body, req.staff?.sub);
  return sendSuccess(res, item, 'Knowledge base item created', 201);
});

export const updateKnowledgeItemController = asyncHandler(async (req: Request, res: Response) => {
  const item = await updateKnowledgeItem(
    String(req.params.itemId),
    req.body,
    req.staff?.sub
  );
  return sendSuccess(res, item, 'Knowledge base item updated');
});

export const deleteKnowledgeItemController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteKnowledgeItem(String(req.params.itemId));
  return sendSuccess(res, result, 'Knowledge base item deleted');
});
