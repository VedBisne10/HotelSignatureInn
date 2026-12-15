import mongoose, { Document, Model, Schema } from 'mongoose';
import { getCurrentRlsActor } from '../../middleware/rlsContext';
import { IHotel, IHotelTiming, IMenuImage } from './hotels.types';

export interface IHotelDocument extends Omit<IHotel, '_id'>, Document {}
export interface IMenuImageDocument extends Omit<IMenuImage, '_id'>, Document {}
export interface IHotelTimingDocument extends Omit<IHotelTiming, '_id'>, Document {}

const hotelSchema = new Schema<IHotelDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 24,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    wifiSsid: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    wifiPassword: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    aboutDescription: {
      type: String,
      trim: true,
      maxlength: 3000,
    },
    checkInTime: {
      type: String,
      default: '14:00',
    },
    checkOutTime: {
      type: String,
      default: '11:00',
    },
    defaultCurrency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
      maxlength: 8,
    },
    totalFloors: {
      type: Number,
      min: 1,
      max: 100,
    },
    totalRooms: {
      type: Number,
      min: 1,
      max: 2000,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const menuImageSchema = new Schema<IMenuImageDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      default: 'Menu Page',
      maxlength: 120,
    },
    imageDataUrl: {
      type: String,
      required: true,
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
  { timestamps: true }
);

menuImageSchema.index({ isActive: 1, sortOrder: 1, createdAt: 1 });
menuImageSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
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
    details: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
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
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
  },
  { timestamps: true }
);

hotelTimingSchema.index({ isActive: 1, sortOrder: 1, createdAt: 1 });
hotelTimingSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    if (getCurrentRlsActor()?.actorType === 'guest') {
      delete obj.updatedBy;
    }
    delete obj.__v;
    return obj;
  },
});

export const HotelModel: Model<IHotelDocument> =
  mongoose.models.Hotel || mongoose.model<IHotelDocument>('Hotel', hotelSchema);

export const MenuImageModel: Model<IMenuImageDocument> =
  mongoose.models.MenuImage || mongoose.model<IMenuImageDocument>('MenuImage', menuImageSchema);

export const HotelTimingModel: Model<IHotelTimingDocument> =
  mongoose.models.HotelTiming ||
  mongoose.model<IHotelTimingDocument>('HotelTiming', hotelTimingSchema);
