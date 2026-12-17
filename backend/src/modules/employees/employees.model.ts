import bcrypt from 'bcryptjs';
import mongoose, { Document, Model, Schema } from 'mongoose';
import { DEPARTMENT_CODE_REGEX, ROLES } from '../../constants';
import { createMongooseRlsPlugin } from '../../middleware/rlsContext';
import { IEmployee } from './employees.types';

export interface IEmployeeDocument extends Omit<IEmployee, '_id'>, Document {
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const pushSubscriptionSubSchema = new Schema(
  {
    endpoint: { type: String, required: true, trim: true, maxlength: 1000 },
    keys: {
      p256dh: { type: String, required: true, trim: true, maxlength: 300 },
      auth: { type: String, required: true, trim: true, maxlength: 200 },
    },
    userAgent: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const employeeSchema = new Schema<IEmployeeDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: [ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF],
      required: true,
      index: true,
    },
    department: {
      type: String,
      lowercase: true,
      trim: true,
      maxlength: 40,
      match: DEPARTMENT_CODE_REGEX,
      required: function (this: IEmployeeDocument) {
        return this.role === ROLES.DEPARTMENT_STAFF;
      },
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    telegramChatId: {
      type: String,
      trim: true,
      maxlength: 64,
    },
    pushSubscriptions: {
      type: [pushSubscriptionSubSchema],
      default: [],
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false }
);

employeeSchema.index({ 'pushSubscriptions.endpoint': 1 });

employeeSchema.methods.comparePassword = async function (
  this: IEmployeeDocument,
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const hashStaffPassword = async (plainPassword: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

employeeSchema.plugin(createMongooseRlsPlugin('Employee'));

// Guarantee secrets & push endpoint keys are never serialized in general responses
employeeSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const obj = ret as unknown as Record<string, unknown>;
    delete obj.passwordHash;
    delete obj.pushSubscriptions;
    delete obj.__v;
    return obj;
  },
});

export const EmployeeModel: Model<IEmployeeDocument> =
  mongoose.models.Employee || mongoose.model<IEmployeeDocument>('Employee', employeeSchema);
