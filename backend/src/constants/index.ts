export const ROLES = {
  ADMIN: 'admin',
  RECEPTION: 'reception',
  DEPARTMENT_STAFF: 'department_staff',
  GUEST: 'guest',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const DEPARTMENTS = {
  HOUSEKEEPING: 'housekeeping',
  RESTAURANT: 'restaurant',
  MAINTENANCE: 'maintenance',
  CONCIERGE: 'concierge',
  RECEPTION: 'reception',
} as const;

export type DepartmentCode = (typeof DEPARTMENTS)[keyof typeof DEPARTMENTS];

export const DEPARTMENT_LIST: DepartmentCode[] = Object.values(DEPARTMENTS);

export const REQUEST_STATUS = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  REASSIGNED: 'reassigned',
  CANCELLED: 'cancelled',
} as const;

export type RequestStatus = (typeof REQUEST_STATUS)[keyof typeof REQUEST_STATUS];

export const REQUEST_PRIORITY = {
  LOW: 'low',
  NORMAL: 'normal',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;

export type RequestPriority = (typeof REQUEST_PRIORITY)[keyof typeof REQUEST_PRIORITY];
