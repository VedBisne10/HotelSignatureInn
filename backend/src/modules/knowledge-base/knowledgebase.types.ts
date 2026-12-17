import { Types } from 'mongoose';

export type KnowledgeCategory =
  | 'general'
  | 'amenities'
  | 'policies'
  | 'wifi'
  | 'timings'
  | 'restaurant_menu'
  | 'concierge_faq'
  | 'hotel_profile';

export interface IKnowledgeItem {
  _id?: Types.ObjectId;
  category: KnowledgeCategory;
  title: string;
  content: string;
  price?: number;
  currency?: string;
  isAvailable: boolean;
  tags: string[];
  isActive: boolean;
  updatedBy?: Types.ObjectId;

  // Single-hotel singleton settings (only used when category === 'hotel_profile')
  hotelName?: string;
  address?: string;
  phone?: string;
  email?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  aboutDescription?: string;
  checkInTime?: string;
  checkOutTime?: string;
  defaultCurrency?: string;
  totalFloors?: number;
  totalRooms?: number;
  telegramBotToken?: string;
  vapidPublicKey?: string;
  vapidPrivateKey?: string;

  createdAt?: Date;
  updatedAt?: Date;
}
