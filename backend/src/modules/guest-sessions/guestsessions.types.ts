import { Types } from 'mongoose';

export type StayStatus = 'active' | 'checked_out';

export interface IGuestMember {
  _id?: Types.ObjectId;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  isPrimary: boolean;
  qrToken: string;
  preferredLanguage: string;
  isActive: boolean;
  lastVerifiedAt?: Date;
}

export interface IGuestSession {
  _id?: Types.ObjectId;
  roomNumber: string;
  roomId?: Types.ObjectId;
  status: StayStatus;
  checkInAt: Date;
  expectedCheckOutAt: Date;
  actualCheckOutAt?: Date;
  checkedInBy?: Types.ObjectId;
  checkedOutBy?: Types.ObjectId;
  guests: IGuestMember[];
  specialNotes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
