import { Types } from 'mongoose';

export interface SingleHotelProfileView {
  _id: string;
  name: string;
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
}

export interface IMenuImage {
  _id?: Types.ObjectId;
  title: string;
  imageData?: Buffer;
  mimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
  originalBytes?: number;
  compressedBytes?: number;
  imageDataUrl?: string;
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
