import { Types } from 'mongoose';

export interface IHotel {
  _id?: Types.ObjectId;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  checkInTime: string;
  checkOutTime: string;
  defaultCurrency: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
