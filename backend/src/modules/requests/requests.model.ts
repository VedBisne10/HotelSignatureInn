import crypto from 'crypto';
import mongoose, { Document, Model, Schema } from 'mongoose';
import {
  DEPARTMENT_CODE_REGEX,
  REQUEST_PRIORITY,
  REQUEST_STATUS,
} from '../../constants';
import { createMongooseRlsPlugin, getCurrentRlsActor } from '../../middleware/rlsContext';
import { createCompressedTextField } from '../../utils/dbCompression';
import { IServiceRequest } from './requests.types';

export interface IServiceRequestDocument extends Omit<IServiceRequest, '_id'>, Document {
  expiresAt?: Date;
}

export const generateTicketNumber = (): string => {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `REQ-${datePart}-${randomPart}`;
};

const serviceRequestSchema = new Schema<IServiceRequestDocument>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      default: generateTicketNumber,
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
    },
    roomNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
      index: true,
    },
    guestName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    department: {
      type: String,
      lowercase: true,
      trim: true,
      maxlength: 40,
      match: DEPARTMENT_CODE_REGEX,
      required: true,
      index: true,
    },
    summaryText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    originalGuestText: createCompressedTextField({ maxLength: 1500, required: true }),
    detectedLanguage: {
      type: String,
      default: 'en',
      trim: true,
      maxlength: 16,
    },
    isFallbackToReception: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: Object.values(REQUEST_STATUS),
      default: REQUEST_STATUS.PENDING,
      index: true,
    },
    priority: {
      type: String,
      enum: Object.values(REQUEST_PRIORITY),
      default: REQUEST_PRIORITY.NORMAL,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    startedAt: {
      type: Date,
    },
    etaMinutes: {
      type: Number,
      min: 1,
      max: 240,
    },
    staffNote: {
      type: String,
      trim: true,
      maxlength: 240,
    },
    reassignedFrom: {
      type: String,
      lowercase: true,
      trim: true,
      maxlength: 40,
    },
    reassignedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    completedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    completedAt: {
      type: Date,
    },
    completionAiMessage: createCompressedTextField({ maxLength: 1000 }),
    expiresAt: {
      type: Date,
      index: { expireAfterSeconds: 0 },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toObject: { getters: true },
  }
);

serviceRequestSchema.index({ department: 1, status: 1, createdAt: -1 });
serviceRequestSchema.plugin(createMongooseRlsPlugin('ServiceRequest'));

// Hide internal staff assignment ObjectIds when serializing tickets for a Guest caller
serviceRequestSchema.set('toJSON', {
  getters: true,
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    const actor = getCurrentRlsActor();
    if (actor?.actorType === 'guest') {
      delete obj.assignedTo;
      delete obj.reassignedBy;
      delete obj.completedBy;
    }
    delete obj.__v;
    return obj;
  },
});

export const ServiceRequestModel: Model<IServiceRequestDocument> =
  mongoose.models.ServiceRequest ||
  mongoose.model<IServiceRequestDocument>('ServiceRequest', serviceRequestSchema);
