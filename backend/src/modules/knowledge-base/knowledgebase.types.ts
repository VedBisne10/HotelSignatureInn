import { Types } from 'mongoose';

export type KnowledgeCategory =
  | 'general'
  | 'amenities'
  | 'policies'
  | 'wifi'
  | 'timings'
  | 'restaurant_menu'
  | 'concierge_faq';

export interface IKnowledgeItem {
  _id?: Types.ObjectId;
  category: KnowledgeCategory;
  title: string;
  content: string;
  price?: number;
  currency?: string;
  isAvailable: boolean;
  tags: string[];
  isActive: boolean;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}
