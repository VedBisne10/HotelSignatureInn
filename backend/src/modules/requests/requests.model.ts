import crypto from 'crypto';
import mongoose, { Document, Model, Schema } from 'mongoose';
import {
  DEPARTMENT_LIST,
  REQUEST_PRIORITY,
  REQUEST_STATUS,
} from '../../constants';
import { IServiceRequest } from './requests.types';

export interface IServiceRequestDocument extends Omit<IServiceRequest, '_id'>, Document {}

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
      enum: DEPARTMENT_LIST,
      required: true,
      index: true,
    },
    summaryText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    originalGuestText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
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
    reassignedFrom: {
      type: String,
      enum: DEPARTMENT_LIST,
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
    completionAiMessage: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

serviceRequestSchema.index({ department: 1, status: 1, createdAt: -1 });

export const ServiceRequestModel: Model<IServiceRequestDocument> =
  mongoose.models.ServiceRequest ||
  mongoose.model<IServiceRequestDocument>('ServiceRequest', serviceRequestSchema);
