import mongoose, { Document, Model, Schema } from 'mongoose';
import { getCurrentRlsActor } from '../../middleware/rlsContext';
import {
  bufferToImageDataUrl,
  createCompressedTextField,
} from '../../utils/dbCompression';
import { IHotelTiming, IMenuImage } from './hotels.types';

export interface IMenuImageDocument extends Omit<IMenuImage, '_id'>, Document {}
export interface IHotelTimingDocument extends Omit<IHotelTiming, '_id'>, Document {}

const menuImageSchema = new Schema<IMenuImageDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      default: 'Menu Page',
      maxlength: 120,
    },
    imageData: {
      type: Buffer,
    },
    mimeType: {
      type: String,
      enum: ['image/webp', 'image/jpeg', 'image/png'],
      default: 'image/webp',
    },
    originalBytes: {
      type: Number,
      min: 0,
    },
    compressedBytes: {
      type: Number,
      min: 0,
    },
    // Legacy fallback field only if older doc existed before Buffer migration
    imageDataUrl: {
      type: String,
    },
    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
  },
  { timestamps: true, versionKey: false }
);

menuImageSchema.index({ isActive: 1, sortOrder: 1, createdAt: 1 });
menuImageSchema.set('toJSON', {
  transform: (doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    const rawImage = (doc as unknown as { imageData?: unknown })?.imageData ?? obj.imageData;
    if (rawImage) {
      const dataUrl = bufferToImageDataUrl(
        rawImage,
        typeof obj.mimeType === 'string' ? obj.mimeType : 'image/webp'
      );
      if (dataUrl) {
        obj.imageDataUrl = dataUrl;
      }
      delete obj.imageData;
    }
    if (getCurrentRlsActor()?.actorType === 'guest') {
      delete obj.uploadedBy;
    }
    delete obj.__v;
    return obj;
  },
});

const hotelTimingSchema = new Schema<IHotelTimingDocument>(
  {
    activity: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    fromTime: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32,
    },
    toTime: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32,
    },
    details: createCompressedTextField({ maxLength: 500, defaultValue: '' }),
    sortOrder: {
      type: Number,
      default: 0,
      index: true,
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
  {
    timestamps: true,
    versionKey: false,
    toObject: { getters: true },
  }
);

hotelTimingSchema.index({ isActive: 1, sortOrder: 1, createdAt: 1 });
hotelTimingSchema.set('toJSON', {
  getters: true,
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    if (getCurrentRlsActor()?.actorType === 'guest') {
      delete obj.updatedBy;
    }
    delete obj.__v;
    return obj;
  },
});

export const MenuImageModel: Model<IMenuImageDocument> =
  mongoose.models.MenuImage || mongoose.model<IMenuImageDocument>('MenuImage', menuImageSchema);

export const HotelTimingModel: Model<IHotelTimingDocument> =
  mongoose.models.HotelTiming ||
  mongoose.model<IHotelTimingDocument>('HotelTiming', hotelTimingSchema);
