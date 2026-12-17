import mongoose, { Document, Model, Schema } from 'mongoose';
import { createMongooseRlsPlugin } from '../../middleware/rlsContext';
import { createCompressedTextField } from '../../utils/dbCompression';
import { IChatMessage } from './chat.types';

export interface IChatMessageDocument extends Omit<IChatMessage, '_id'>, Document {
  expiresAt?: Date;
}

const chatMessageSchema = new Schema<IChatMessageDocument>(
  {
    stayId: {
      type: Schema.Types.ObjectId,
      ref: 'GuestSession',
      required: true,
      index: true,
    },
    guestMemberId: {
      type: Schema.Types.ObjectId,
    },
    guestName: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    sender: {
      type: String,
      enum: ['guest', 'ai', 'system'],
      required: true,
    },
    text: createCompressedTextField({ maxLength: 2500, required: true }),
    detectedLanguage: {
      type: String,
      default: 'en',
      trim: true,
      maxlength: 16,
    },
    intent: {
      type: String,
      enum: [
        'info_query',
        'order_confirmation_pending',
        'service_request',
        'unclear_or_escalation',
      ],
    },
    linkedRequestId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceRequest',
    },
    expiresAt: {
      type: Date,
      index: { expireAfterSeconds: 0 },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { getters: true },
    toObject: { getters: true },
  }
);

chatMessageSchema.index({ stayId: 1, createdAt: 1 });
chatMessageSchema.plugin(createMongooseRlsPlugin('ChatMessage'));

export const ChatMessageModel: Model<IChatMessageDocument> =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessageDocument>('ChatMessage', chatMessageSchema);
