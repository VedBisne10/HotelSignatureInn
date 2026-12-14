export const ROLES = {
  ADMIN: 'admin',
  RECEPTION: 'reception',
  DEPARTMENT_STAFF: 'department_staff',
  GUEST: 'guest',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

/**
 * Core default department slugs (Reception is always preserved as the front-desk fallback).
 * Administrators can dynamically create, edit, or delete custom departments in MongoDB.
 */
export const DEPARTMENTS = {
  HOUSEKEEPING: 'housekeeping',
  RESTAURANT: 'restaurant',
  MAINTENANCE: 'maintenance',
  CONCIERGE: 'concierge',
  RECEPTION: 'reception',
} as const;

export type DepartmentCode = string;

export const DEPARTMENT_CODE_REGEX = /^[a-z0-9_-]{2,40}$/;

export const DEFAULT_DEPARTMENTS: ReadonlyArray<{
  code: string;
  name: string;
  description: string;
}> = [
  {
    code: DEPARTMENTS.HOUSEKEEPING,
    name: 'Housekeeping',
    description: '',
  },
  {
    code: DEPARTMENTS.RESTAURANT,
    name: 'Restaurant & Room Service',
    description: '',
  },
  {
    code: DEPARTMENTS.MAINTENANCE,
    name: 'Maintenance & Engineering',
    description: '',
  },
  {
    code: DEPARTMENTS.CONCIERGE,
    name: 'Concierge & Bell Desk',
    description: '',
  },
  {
    code: DEPARTMENTS.RECEPTION,
    name: 'Reception & Front Desk',
    description: '',
  },
];

export const DEPARTMENT_LIST: string[] = DEFAULT_DEPARTMENTS.map((d) => d.code);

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
