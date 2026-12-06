import { Types } from 'mongoose';

export type QRCodeStatus = 'active' | 'revoked' | 'expired';

export interface IQRCodeRecord {
  _id?: Types.ObjectId;
  qrToken: string;
  stayId: Types.ObjectId;
  guestMemberId: Types.ObjectId;
  roomNumber: string;
  guestFirstName: string;
  guestLastName: string;
  guestChatUrl: string;
  qrDataUrl?: string;
  status: QRCodeStatus;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
