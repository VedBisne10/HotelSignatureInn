import mongoose from 'mongoose';
import { AppError } from '../../utils/apiResponse';
import { HotelTimingModel } from '../hotels/hotels.model';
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
  const filter: Record<string, unknown> = options.category
    ? { category: options.category }
    : { category: { $ne: 'hotel_profile' } };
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
  const canQueryTimings =
    mongoose.connection.readyState === 1 ||
    'mock' in (HotelTimingModel.find as unknown as Record<string, unknown>);

  const [items, structuredTimings] = await Promise.all([
    KnowledgeItemModel.find({
      isActive: true,
      category: { $ne: 'hotel_profile' },
    }).sort({
      category: 1,
      title: 1,
    }),
    canQueryTimings
      ? HotelTimingModel.find({ isActive: true }).sort({
          sortOrder: 1,
          createdAt: 1,
        })
      : Promise.resolve([]),
  ]);

  const lines: string[] = [];

  for (const timing of structuredTimings) {
    const detailSuffix = timing.details ? ` (${timing.details})` : '';
    lines.push(
      `[TIMINGS] ${timing.activity}: ${timing.fromTime} to ${timing.toTime}${detailSuffix}`
    );
  }

  for (const item of items) {
    if (item.category === 'restaurant_menu') {
      const availability = item.isAvailable ? 'Available' : 'Sold Out';
      const priceTag =
        typeof item.price === 'number' ? ` - ${item.currency || 'USD'} ${item.price}` : '';
      // Compact 1-line menu summary to minimize LLM input tokens (guests browse full menu images in the Menu tab)
      lines.push(`[RESTAURANT MENU | ${availability}] ${item.title}${priceTag}`);
    } else {
      lines.push(`[${item.category.toUpperCase()}] ${item.title}: ${item.content}`);
    }
  }

  if (lines.length === 0) {
    return 'No custom hotel knowledge base entries configured yet.';
  }

  return lines.join('\n');
};
