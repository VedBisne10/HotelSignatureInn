import mongoose, { Document, Model, Schema } from 'mongoose';
import { createCompressedTextField } from '../../utils/dbCompression';
import { IRoom } from './rooms.types';

export interface IRoomDocument extends Omit<IRoom, '_id'>, Document {}

const roomSchema = new Schema<IRoomDocument>(
  {
    roomNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 20,
    },
    floor: {
      type: Number,
      required: true,
      min: 0,
      max: 200,
    },
    roomType: {
      type: String,
      enum: ['standard', 'deluxe', 'suite', 'executive'],
      default: 'standard',
    },
    capacity: {
      type: Number,
      default: 2,
      min: 1,
      max: 20,
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'maintenance'],
      default: 'available',
      index: true,
    },
    notes: createCompressedTextField({ maxLength: 300 }),
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { getters: true },
    toObject: { getters: true },
  }
);

export const RoomModel: Model<IRoomDocument> =
  mongoose.models.Room || mongoose.model<IRoomDocument>('Room', roomSchema);
