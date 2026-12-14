import mongoose, { Document, Model, Schema } from 'mongoose';
import { DEPARTMENT_CODE_REGEX } from '../../constants';
import { IDepartment } from './departments.types';

export interface IDepartmentDocument extends Omit<IDepartment, '_id'>, Document {}

const departmentSchema = new Schema<IDepartmentDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 40,
      match: DEPARTMENT_CODE_REGEX,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      default: '',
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
      index: true,
    },
  },
  { timestamps: true }
);

export const DepartmentModel: Model<IDepartmentDocument> =
  mongoose.models.Department || mongoose.model<IDepartmentDocument>('Department', departmentSchema);
