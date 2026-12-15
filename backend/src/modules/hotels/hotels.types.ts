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
  aboutDescription?: string;
  checkInTime: string;
  checkOutTime: string;
  defaultCurrency: string;
  totalFloors?: number;
  totalRooms?: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IMenuImage {
  _id?: Types.ObjectId;
  title: string;
  imageDataUrl: string;
  sortOrder: number;
  isActive: boolean;
  uploadedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IHotelTiming {
  _id?: Types.ObjectId;
  activity: string;
  fromTime: string;
  toTime: string;
  details?: string;
  sortOrder: number;
  isActive: boolean;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}
