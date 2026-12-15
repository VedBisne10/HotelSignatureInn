import mongoose, { Document, Model, Schema } from 'mongoose';
import { createMongooseRlsPlugin } from '../../middleware/rlsContext';
import { IQRCodeRecord } from './qrcodes.types';

export interface IQRCodeDocument extends Omit<IQRCodeRecord, '_id'>, Document {}

const qrCodeSchema = new Schema<IQRCodeDocument>(
  {
    qrToken: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    stayId: {
      type: Schema.Types.ObjectId,
      ref: 'GuestSession',
      required: true,
      index: true,
    },
    guestMemberId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    roomNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    guestFirstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    guestLastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    guestChatUrl: {
      type: String,
      required: true,
      trim: true,
    },
    qrDataUrl: {
      type: String,
    },
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revokedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

qrCodeSchema.plugin(createMongooseRlsPlugin('QRCode'));

export const QRCodeModel: Model<IQRCodeDocument> =
  mongoose.models.QRCode || mongoose.model<IQRCodeDocument>('QRCode', qrCodeSchema);
