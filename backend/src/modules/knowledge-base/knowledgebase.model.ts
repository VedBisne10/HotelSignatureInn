import mongoose, { Document, Model, Schema } from 'mongoose';
import { getCurrentRlsActor } from '../../middleware/rlsContext';
import { IKnowledgeItem } from './knowledgebase.types';

export interface IKnowledgeItemDocument extends Omit<IKnowledgeItem, '_id'>, Document {}

const knowledgeItemSchema = new Schema<IKnowledgeItemDocument>(
  {
    category: {
      type: String,
      enum: [
        'general',
        'amenities',
        'policies',
        'wifi',
        'timings',
        'restaurant_menu',
        'concierge_faq',
      ],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    price: {
      type: Number,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
      maxlength: 8,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
  },
  { timestamps: true }
);

knowledgeItemSchema.index({ category: 1, isActive: 1 });
knowledgeItemSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    if (getCurrentRlsActor()?.actorType === 'guest') {
      delete obj.updatedBy;
    }
    delete obj.__v;
    return obj;
  },
});

export const KnowledgeItemModel: Model<IKnowledgeItemDocument> =
  mongoose.models.KnowledgeItem ||
  mongoose.model<IKnowledgeItemDocument>('KnowledgeItem', knowledgeItemSchema);
