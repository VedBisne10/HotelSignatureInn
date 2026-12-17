import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { createMongooseRlsPlugin } from '../../middleware/rlsContext';
import { createCompressedTextField } from '../../utils/dbCompression';
import { IGuestMember, IGuestSession } from './guestsessions.types';

export interface IGuestMemberSubdoc extends Omit<IGuestMember, '_id'>, Types.Subdocument {
  _id: Types.ObjectId;
}

export interface IGuestSessionDocument extends Omit<IGuestSession, '_id' | 'guests'>, Document {
  guests: Types.DocumentArray<IGuestMemberSubdoc>;
}

const guestMemberSchema = new Schema<IGuestMemberSubdoc>(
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
    isPrimary: {
      type: Boolean,
      default: false,
    },
    qrToken: {
      type: String,
      required: true,
      trim: true,
    },
    preferredLanguage: {
      type: String,
      default: 'en',
      trim: true,
      maxlength: 16,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastVerifiedAt: {
      type: Date,
    },
  },
  { _id: true }
);

const guestSessionSchema = new Schema<IGuestSessionDocument>(
  {
    roomNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
      index: true,
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
    },
    status: {
      type: String,
      enum: ['active', 'checked_out'],
      default: 'active',
      index: true,
    },
    checkInAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    expectedCheckOutAt: {
      type: Date,
      required: true,
    },
    actualCheckOutAt: {
      type: Date,
    },
    checkedInBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    checkedOutBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    guests: {
      type: [guestMemberSchema],
      validate: {
        validator: (arr: unknown[]) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one guest member is required for a stay.',
      },
    },
    specialNotes: createCompressedTextField({ maxLength: 500 }),
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { getters: true },
    toObject: { getters: true },
  }
);

guestSessionSchema.index({ roomNumber: 1, status: 1 });
guestSessionSchema.plugin(createMongooseRlsPlugin('GuestSession'));

export const GuestSessionModel: Model<IGuestSessionDocument> =
  mongoose.models.GuestSession ||
  mongoose.model<IGuestSessionDocument>('GuestSession', guestSessionSchema);
