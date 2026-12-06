import { z } from 'zod';

const knowledgeCategories = [
  'general',
  'amenities',
  'policies',
  'wifi',
  'timings',
  'restaurant_menu',
  'concierge_faq',
] as const;

export const createKnowledgeItemBodySchema = z.object({
  category: z.enum(knowledgeCategories),
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(2).max(2500),
  price: z.coerce.number().min(0).optional(),
  currency: z.string().trim().max(8).optional().default('USD'),
  isAvailable: z.boolean().optional().default(true),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export const updateKnowledgeItemBodySchema = createKnowledgeItemBodySchema.partial();

export const knowledgeItemIdParamsSchema = z.object({
  itemId: z.string().trim().min(1),
});

export const listKnowledgeQuerySchema = z.object({
  category: z.enum(knowledgeCategories).optional(),
  includeInactive: z.enum(['true', 'false']).optional(),
});

export type CreateKnowledgeItemInput = z.infer<typeof createKnowledgeItemBodySchema>;
export type UpdateKnowledgeItemInput = z.infer<typeof updateKnowledgeItemBodySchema>;
