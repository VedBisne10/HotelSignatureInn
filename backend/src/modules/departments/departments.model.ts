import mongoose, { Document, Model, Schema } from 'mongoose';
import { DEPARTMENT_LIST } from '../../constants';
import { IDepartment } from './departments.types';

export interface IDepartmentDocument extends Omit<IDepartment, '_id'>, Document {}

const departmentSchema = new Schema<IDepartmentDocument>(
  {
    code: {
      type: String,
      enum: DEPARTMENT_LIST,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    contactExtension: {
      type: String,
      trim: true,
      maxlength: 20,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const DepartmentModel: Model<IDepartmentDocument> =
  mongoose.models.Department || mongoose.model<IDepartmentDocument>('Department', departmentSchema);
