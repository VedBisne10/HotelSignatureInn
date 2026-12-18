import { Types } from 'mongoose';
import { DepartmentCode, RequestPriority, RequestStatus } from '../../constants';

export interface IServiceRequest {
  _id?: Types.ObjectId;
  ticketNumber: string;
  stayId: Types.ObjectId;
  guestMemberId?: Types.ObjectId;
  roomNumber: string;
  guestName: string;
  department: DepartmentCode;
  summaryText: string;
  originalGuestText: string;
  detectedLanguage: string;
  isFallbackToReception: boolean;
  status: RequestStatus;
  priority: RequestPriority;
  assignedTo?: Types.ObjectId;
  startedAt?: Date;
  etaMinutes?: number;
  staffNote?: string;
  reassignedFrom?: DepartmentCode;
  reassignedBy?: Types.ObjectId;
  completedBy?: Types.ObjectId;
  completedAt?: Date;
  completionAiMessage?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
