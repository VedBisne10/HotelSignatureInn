import { Types } from 'mongoose';
import { DepartmentCode } from '../../constants';

export interface IDepartment {
  _id?: Types.ObjectId;
  code: DepartmentCode;
  name: string;
  description: string;
  contactExtension?: string;
  telegramChatId?: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
