import { Types } from 'mongoose';
import { DepartmentCode, UserRole } from '../../constants';

export type StaffRole = Exclude<UserRole, 'guest'>;

export interface IEmployee {
  _id?: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: StaffRole;
  department?: DepartmentCode;
  phone?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
