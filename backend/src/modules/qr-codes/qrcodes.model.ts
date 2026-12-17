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
    stayId: {
      type: Schema.Types.ObjectId,
      ref: 'GuestSession',
      index: true,
    },
    guestMemberId: {
      type: Schema.Types.ObjectId,
    },
    guestFirstName: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    guestLastName: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    guestChatUrl: {
      type: String,
      required: true,
      trim: true,
    },
    // Intentionally NOT stored persistently when dynamically computed in memory (saves ~90% QR storage)
    qrDataUrl: {
      type: String,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'revoked', 'expired'],
      default: 'inactive',
      index: true,
    },
    expiresAt: {
      type: Date,
    },
    activatedAt: {
      type: Date,
    },
    revokedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

// NOTE: Permanent per-room QR records are NEVER deleted via TTL; they persist across stays
// and toggle between `inactive` (unoccupied) and `active` (checked-in).
qrCodeSchema.plugin(createMongooseRlsPlugin('QRCode'));

export const QRCodeModel: Model<IQRCodeDocument> =
  mongoose.models.QRCode || mongoose.model<IQRCodeDocument>('QRCode', qrCodeSchema);
