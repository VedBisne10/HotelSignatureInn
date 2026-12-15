import mongoose, { Document, Model, Schema } from 'mongoose';
import { createMongooseRlsPlugin } from '../../middleware/rlsContext';
import { IChatMessage } from './chat.types';

export interface IChatMessageDocument extends Omit<IChatMessage, '_id'>, Document {}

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
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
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
  },
  { timestamps: true }
);

chatMessageSchema.index({ stayId: 1, createdAt: 1 });
chatMessageSchema.plugin(createMongooseRlsPlugin('ChatMessage'));

export const ChatMessageModel: Model<IChatMessageDocument> =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessageDocument>('ChatMessage', chatMessageSchema);
