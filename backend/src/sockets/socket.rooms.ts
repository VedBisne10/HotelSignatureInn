import { DepartmentCode } from '../constants';

export const SOCKET_ROOMS = {
  ADMIN_ALL: 'admin:all',
  stay: (stayId: string): string => `stay:${stayId}`,
  guest: (guestId: string): string => `guest:${guestId}`,
  department: (department: DepartmentCode): string => `dept:${department}`,
} as const;
