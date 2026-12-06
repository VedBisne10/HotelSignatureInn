import mongoose, { Document, Model, Schema } from 'mongoose';
import { IHotel } from './hotels.types';

export interface IHotelDocument extends Omit<IHotel, '_id'>, Document {}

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
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const HotelModel: Model<IHotelDocument> =
  mongoose.models.Hotel || mongoose.model<IHotelDocument>('Hotel', hotelSchema);
