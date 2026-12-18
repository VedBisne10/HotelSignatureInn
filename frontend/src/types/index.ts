export type UserRole = 'admin' | 'reception' | 'department_staff' | 'guest';

export type DepartmentCode = string;

export interface DepartmentRecord {
  _id?: string;
  code: string;
  name: string;
  description?: string;
  contactExtension?: string;
  isActive: boolean;
}

export const ALL_DEPARTMENTS: { code: DepartmentCode; label: string }[] = [
  { code: 'housekeeping', label: 'Housekeeping' },
  { code: 'restaurant', label: 'Restaurant & Room Service' },
  { code: 'maintenance', label: 'Maintenance & Engineering' },
  { code: 'concierge', label: 'Concierge & Bell Desk' },
  { code: 'reception', label: 'Reception & Front Desk' },
];

export type RequestStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'reassigned'
  | 'cancelled';

export type RequestPriority = 'low' | 'normal' | 'high' | 'urgent';

export type KnowledgeCategory =
  | 'general'
  | 'amenities'
  | 'policies'
  | 'wifi'
  | 'timings'
  | 'restaurant_menu'
  | 'concierge_faq';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Exclude<UserRole, 'guest'>;
  department?: DepartmentCode;
  phone?: string;
  isActive?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface GuestSessionInfo {
  guestId: string;
  stayId: string;
  qrToken: string;
  roomNumber: string;
  firstName: string;
  lastName: string;
  preferredLanguage?: string;
  expectedCheckOutAt?: string;
}

export interface QuickReplyChip {
  id: string;
  label: string;
  prompt: string;
}

export interface ChatMessage {
  _id: string;
  stayId: string;
  guestMemberId?: string;
  guestName?: string;
  sender: 'guest' | 'ai' | 'system';
  text: string;
  detectedLanguage?: string;
  intent?:
    | 'info_query'
    | 'order_confirmation_pending'
    | 'service_request'
    | 'unclear_or_escalation';
  linkedRequestId?: string;
  createdAt: string;
}

export interface ServiceRequest {
  _id: string;
  ticketNumber: string;
  stayId: string;
  guestMemberId?: string;
  roomNumber: string;
  guestName: string;
  department: DepartmentCode;
  summaryText: string;
  originalGuestText: string;
  detectedLanguage?: string;
  isFallbackToReception: boolean;
  status: RequestStatus;
  priority: RequestPriority;
  startedAt?: string;
  etaMinutes?: number;
  staffNote?: string;
  reassignedFrom?: DepartmentCode;
  completionAiMessage?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QRCodeRecord {
  _id: string;
  qrToken: string;
  roomNumber: string;
  roomId?: string;
  stayId?: string;
  guestMemberId?: string;
  guestFirstName?: string;
  guestLastName?: string;
  guestChatUrl: string;
  qrDataUrl?: string;
  status: 'active' | 'inactive' | 'revoked' | 'expired';
  expiresAt?: string;
  activatedAt?: string;
  revokedAt?: string;
  floor?: number;
  roomType?: string;
  activeGuestNames?: string;
}

export interface StayGuestMember {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  isPrimary: boolean;
  qrToken: string;
  preferredLanguage: string;
  isActive: boolean;
  lastVerifiedAt?: string;
}

export interface GuestStayRecord {
  _id: string;
  roomNumber: string;
  status: 'active' | 'checked_out';
  checkInAt: string;
  expectedCheckOutAt: string;
  actualCheckOutAt?: string;
  guests: StayGuestMember[];
  specialNotes?: string;
  qrCodes?: QRCodeRecord[];
}

export interface KnowledgeItem {
  _id: string;
  category: KnowledgeCategory;
  title: string;
  content: string;
  price?: number;
  currency?: string;
  isAvailable: boolean;
  tags: string[];
  isActive: boolean;
  updatedAt: string;
}

export interface HotelProfile {
  _id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  aboutDescription?: string;
  checkInTime: string;
  checkOutTime: string;
  defaultCurrency: string;
}

export interface MenuImageRecord {
  _id: string;
  title: string;
  imageDataUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HotelTimingRecord {
  _id: string;
  activity: string;
  fromTime: string;
  toTime: string;
  details?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoomRecord {
  _id: string;
  roomNumber: string;
  floor: number;
  roomType: 'standard' | 'deluxe' | 'suite' | 'executive';
  capacity: number;
  status: 'available' | 'occupied' | 'maintenance';
  notes?: string;
  isActive: boolean;
}

export interface RoomLayoutConfig {
  totalFloors: number;
  totalRooms: number;
  rooms: RoomRecord[];
}

export interface OperationsOverview {
  activeStaysCount: number;
  rooms: {
    available: number;
    occupied: number;
    maintenance: number;
  };
  requestsByStatus: {
    pending: number;
    in_progress: number;
    completed: number;
  };
  openRequestsByDepartment: Record<string, number>;
  receptionFallbackOpenCount: number;
}

export interface AiRoutingPreviewResult {
  replyToGuest: string;
  detectedLanguage: string;
  intent:
    | 'info_query'
    | 'order_confirmation_pending'
    | 'service_request'
    | 'unclear_or_escalation';
  confidence: number;
  routing: {
    shouldCreateTicket: boolean;
    department: DepartmentCode | null;
    isFallbackToReception: boolean;
    priority: RequestPriority;
    formattedRequest: string | null;
  };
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
  staffRegistrationRequiresCode?: boolean;
  timestamp: string;
}
