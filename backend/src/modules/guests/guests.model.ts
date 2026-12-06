import mongoose, { Document, Model, Schema } from 'mongoose';
import { IGuestProfile } from './guests.types';

export interface IGuestProfileDocument extends Omit<IGuestProfile, '_id'>, Document {}

const guestProfileSchema = new Schema<IGuestProfileDocument>(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 150,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    preferredLanguage: {
      type: String,
      default: 'en',
      trim: true,
      maxlength: 16,
    },
    totalStays: {
      type: Number,
      default: 1,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

export const GuestProfileModel: Model<IGuestProfileDocument> =
  mongoose.models.GuestProfile ||
  mongoose.model<IGuestProfileDocument>('GuestProfile', guestProfileSchema);
