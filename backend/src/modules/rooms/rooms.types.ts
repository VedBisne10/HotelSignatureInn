import { Types } from 'mongoose';

export type RoomCategory = 'standard' | 'deluxe' | 'suite' | 'executive';
export type RoomStatus = 'available' | 'occupied' | 'maintenance';

export interface IRoom {
  _id?: Types.ObjectId;
  roomNumber: string;
  floor: number;
  roomType: RoomCategory;
  capacity: number;
  status: RoomStatus;
  notes?: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
