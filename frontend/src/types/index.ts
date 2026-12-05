export type UserRole = 'admin' | 'reception' | 'department_staff' | 'guest';

export type DepartmentCode =
  | 'housekeeping'
  | 'restaurant'
  | 'maintenance'
  | 'concierge'
  | 'reception';

export type RequestStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'reassigned'
  | 'cancelled';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Exclude<UserRole, 'guest'>;
  department?: DepartmentCode;
}

export interface GuestSessionInfo {
  guestId: string;
  stayId: string;
  qrToken: string;
  roomNumber: string;
  firstName: string;
  lastName: string;
  preferredLanguage?: string;
}

export interface ChatMessage {
  id: string;
  stayId: string;
  guestId?: string;
  sender: 'guest' | 'ai' | 'system';
  text: string;
  detectedLanguage?: string;
  createdAt: string;
}

export interface ServiceRequest {
  id: string;
  ticketNumber: string;
  stayId: string;
  roomNumber: string;
  guestName: string;
  department: DepartmentCode;
  summaryText: string;
  originalGuestText: string;
  detectedLanguage?: string;
  status: RequestStatus;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface HealthDiagnostics {
  service: string;
  hotelName: string;
  environment: string;
  uptimeSeconds: number;
  database: 'connected' | 'connecting' | 'disconnected' | 'unconfigured';
  aiModuleConfigured: boolean;
  aiModel: string;
  timestamp: string;
}
