import { Types } from 'mongoose';

export interface IGuestProfile {
  _id?: Types.ObjectId;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  preferredLanguage: string;
  totalStays: number;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
