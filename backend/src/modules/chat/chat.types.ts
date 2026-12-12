import { Types } from 'mongoose';

export type ChatSender = 'guest' | 'ai' | 'system';
export type ChatIntent =
  | 'info_query'
  | 'order_confirmation_pending'
  | 'service_request'
  | 'unclear_or_escalation';

export interface IChatMessage {
  _id?: Types.ObjectId;
  stayId: Types.ObjectId;
  guestMemberId?: Types.ObjectId;
  guestName?: string;
  sender: ChatSender;
  text: string;
  detectedLanguage: string;
  intent?: ChatIntent;
  linkedRequestId?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}
