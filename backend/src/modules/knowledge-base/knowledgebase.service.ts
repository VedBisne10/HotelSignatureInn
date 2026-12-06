import mongoose from 'mongoose';
import { AppError } from '../../utils/apiResponse';
import { KnowledgeItemModel } from './knowledgebase.model';
import { KnowledgeCategory } from './knowledgebase.types';
import {
  CreateKnowledgeItemInput,
  UpdateKnowledgeItemInput,
} from './knowledgebase.validation';

export const listKnowledgeItems = async (options: {
  category?: KnowledgeCategory;
  includeInactive?: boolean;
}) => {
  const filter: Record<string, unknown> = {};
  if (options.category) {
    filter.category = options.category;
  }
  if (!options.includeInactive) {
    filter.isActive = true;
  }

  return KnowledgeItemModel.find(filter).sort({ category: 1, title: 1 });
};

export const createKnowledgeItem = async (
  input: CreateKnowledgeItemInput,
  staffId?: string
) => {
  return KnowledgeItemModel.create({
    ...input,
    updatedBy: staffId && mongoose.isValidObjectId(staffId) ? staffId : undefined,
  });
};

export const updateKnowledgeItem = async (
  itemId: string,
  input: UpdateKnowledgeItemInput,
  staffId?: string
) => {
  const payload: Record<string, unknown> = { ...input };
  if (staffId && mongoose.isValidObjectId(staffId)) {
    payload.updatedBy = staffId;
  }

  const updated = await KnowledgeItemModel.findByIdAndUpdate(itemId, payload, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError('Knowledge base item not found.', 404, 'KNOWLEDGE_ITEM_NOT_FOUND');
  }

  return updated;
};

export const deleteKnowledgeItem = async (itemId: string) => {
  const deleted = await KnowledgeItemModel.findByIdAndDelete(itemId);
  if (!deleted) {
    throw new AppError('Knowledge base item not found.', 404, 'KNOWLEDGE_ITEM_NOT_FOUND');
  }
  return { id: itemId, deleted: true };
};

/**
 * Formats active hotel knowledge and available restaurant menu items into a concise
 * reference string for the separate OpenAI module (Phase 4).
 */
export const getFormattedKnowledgeContextForAI = async (): Promise<string> => {
  const items = await KnowledgeItemModel.find({ isActive: true }).sort({
    category: 1,
    title: 1,
  });

  if (items.length === 0) {
    return 'No custom hotel knowledge base entries configured yet.';
  }

  return items
    .map((item) => {
      if (item.category === 'restaurant_menu') {
        const availability = item.isAvailable ? 'Available' : 'Currently Unavailable';
        const priceTag =
          typeof item.price === 'number' ? ` - ${item.currency || 'USD'} ${item.price}` : '';
        return `[RESTAURANT MENU | ${availability}] ${item.title}${priceTag}: ${item.content}`;
      }
      return `[${item.category.toUpperCase()}] ${item.title}: ${item.content}`;
    })
    .join('\n');
};
