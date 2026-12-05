import { DepartmentCode, UserRole } from '../constants';

export interface StaffJwtPayload {
  tokenType: 'staff';
  sub: string;
  email: string;
  name: string;
  role: Exclude<UserRole, 'guest'>;
  department?: DepartmentCode;
  hotelId?: string;
}

export interface GuestJwtPayload {
  tokenType: 'guest';
  sub: string; // guestId / member id
  stayId: string;
  qrToken: string;
  roomNumber: string;
  firstName: string;
  lastName: string;
  preferredLanguage?: string;
  hotelId?: string;
}

export type AuthJwtPayload = StaffJwtPayload | GuestJwtPayload;
