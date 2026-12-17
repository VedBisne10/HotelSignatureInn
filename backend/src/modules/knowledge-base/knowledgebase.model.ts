import mongoose, { Document, Model, Schema } from 'mongoose';
import { getCurrentRlsActor } from '../../middleware/rlsContext';
import { createCompressedTextField } from '../../utils/dbCompression';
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
        'hotel_profile',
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
    content: createCompressedTextField({ maxLength: 2500, defaultValue: '' }),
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

    // Single-hotel configuration fields (used strictly on the singleton `hotel_profile` doc)
    hotelName: { type: String, trim: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 300 },
    phone: { type: String, trim: true, maxlength: 40 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    wifiSsid: { type: String, trim: true, maxlength: 80 },
    wifiPassword: { type: String, trim: true, maxlength: 80 },
    aboutDescription: createCompressedTextField({ maxLength: 3000 }),
    checkInTime: { type: String, trim: true, maxlength: 16 },
    checkOutTime: { type: String, trim: true, maxlength: 16 },
    defaultCurrency: { type: String, uppercase: true, trim: true, maxlength: 8 },
    totalFloors: { type: Number, min: 0, max: 100 },
    totalRooms: { type: Number, min: 0, max: 2000 },
    telegramBotToken: { type: String, trim: true, select: false, maxlength: 120 },
    vapidPublicKey: { type: String, trim: true, select: false, maxlength: 200 },
    vapidPrivateKey: { type: String, trim: true, select: false, maxlength: 200 },
  },
  {
    timestamps: true,
    versionKey: false,
    toObject: { getters: true },
  }
);

knowledgeItemSchema.index({ category: 1, isActive: 1 });
knowledgeItemSchema.set('toJSON', {
  getters: true,
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    delete obj.telegramBotToken;
    delete obj.vapidPublicKey;
    delete obj.vapidPrivateKey;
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
