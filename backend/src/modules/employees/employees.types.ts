import { Types } from 'mongoose';
import { DepartmentCode, UserRole } from '../../constants';

export type StaffRole = Exclude<UserRole, 'guest'>;

export interface IEmployeePushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  isActive: boolean;
  updatedAt?: Date;
}

export interface IEmployee {
  _id?: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: StaffRole;
  department?: DepartmentCode;
  phone?: string;
  telegramChatId?: string;
  pushSubscriptions?: IEmployeePushSubscription[];
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
