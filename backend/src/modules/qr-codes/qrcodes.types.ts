import { Types } from 'mongoose';

export type QRCodeStatus = 'active' | 'inactive' | 'revoked' | 'expired';

export interface IQRCodeRecord {
  _id?: Types.ObjectId;
  qrToken: string;
  roomNumber: string;
  roomId?: Types.ObjectId;
  stayId?: Types.ObjectId;
  guestMemberId?: Types.ObjectId;
  guestFirstName?: string;
  guestLastName?: string;
  guestChatUrl: string;
  qrDataUrl?: string;
  status: QRCodeStatus;
  expiresAt?: Date;
  activatedAt?: Date;
  revokedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
