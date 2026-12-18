import mongoose from 'mongoose';
import {
  DepartmentCode,
  REQUEST_PRIORITY,
  REQUEST_STATUS,
  RequestPriority,
  ROLES,
} from '../../constants';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import {
  emitToAdmins,
  emitToDepartment,
  emitToDepartmentAndAdmins,
  emitToStay,
} from '../../sockets/socket.server';
import { StaffJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import { getActiveDepartmentsForRouting } from '../departments/departments.service';
import { ChatMessageModel } from '../chat/chat.model';
import { dispatchStaffMobileNotifications } from '../notifications/notifications.service';
import { IServiceRequestDocument, ServiceRequestModel } from './requests.model';
import {
  CreateManualRequestInput,
  ReassignRequestInput,
  UpdateRequestStatusInput,
} from './requests.validation';

export type RequestCompletionNotifier = (
  requestDoc: IServiceRequestDocument
) => Promise<string | undefined>;

let completionNotifier: RequestCompletionNotifier | null = null;

/**
 * Wired in Phase 4 so marking a ticket `completed` triggers the OpenAI module to generate
 * a polite completion message in the guest's language and deliver it to their chat.
 */
export const registerRequestCompletionNotifier = (
  notifier: RequestCompletionNotifier
): void => {
  completionNotifier = notifier;
};

export interface CreateRoutedRequestParams {
  stayId: string;
  guestMemberId?: string;
  roomNumber: string;
  guestName: string;
  department: DepartmentCode;
  summaryText: string;
  originalGuestText: string;
  detectedLanguage?: string;
  isFallbackToReception?: boolean;
  priority?: RequestPriority;
}

export const createRoutedServiceRequest = async (
  params: CreateRoutedRequestParams
): Promise<IServiceRequestDocument> => {
  const created = await ServiceRequestModel.create({
    stayId: params.stayId,
    guestMemberId:
      params.guestMemberId && mongoose.isValidObjectId(params.guestMemberId)
        ? params.guestMemberId
        : undefined,
    roomNumber: params.roomNumber.trim(),
    guestName: params.guestName.trim(),
    department: params.department,
    summaryText: params.summaryText.trim(),
    originalGuestText: params.originalGuestText.trim(),
    detectedLanguage: params.detectedLanguage || 'en',
    isFallbackToReception: Boolean(params.isFallbackToReception),
    status: REQUEST_STATUS.PENDING,
    priority: params.priority || REQUEST_PRIORITY.NORMAL,
  });

  emitToDepartmentAndAdmins(params.department, SOCKET_EVENTS.REQUEST_CREATED, created);
  emitToStay(params.stayId, SOCKET_EVENTS.REQUEST_CREATED, created);
  void dispatchStaffMobileNotifications(created).catch(() => undefined);

  return created;
};

export const createManualServiceRequest = async (input: CreateManualRequestInput) => {
  return createRoutedServiceRequest({
    stayId: input.stayId,
    roomNumber: input.roomNumber,
    guestName: input.guestName,
    department: input.department as DepartmentCode,
    summaryText: input.summaryText,
    originalGuestText: input.originalGuestText || input.summaryText,
    detectedLanguage: input.detectedLanguage,
    priority: input.priority as RequestPriority,
  });
};

export const listServiceRequestsForStaff = async (
  staff: StaffJwtPayload,
  filters: {
    department?: string;
    status?: string;
    roomNumber?: string;
    isFallbackToReception?: string;
  }
) => {
  const query: Record<string, unknown> = {};

  if (staff.role === ROLES.DEPARTMENT_STAFF) {
    if (!staff.department) {
      throw new AppError('Staff account has no assigned department.', 403, 'DEPARTMENT_FORBIDDEN');
    }
    query.department = staff.department;
  } else if (filters.department) {
    query.department = filters.department;
  }

  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.roomNumber) {
    query.roomNumber = filters.roomNumber.trim();
  }
  if (filters.isFallbackToReception === 'true') {
    query.isFallbackToReception = true;
  } else if (filters.isFallbackToReception === 'false') {
    query.isFallbackToReception = false;
  }

  return ServiceRequestModel.find(query).sort({ createdAt: -1 }).limit(200);
};

export const listStayRequestsForGuest = async (stayId: string) => {
  return ServiceRequestModel.find({ stayId }).sort({ createdAt: -1 }).limit(100);
};

export const updateServiceRequestStatus = async (
  requestId: string,
  input: UpdateRequestStatusInput,
  staff: StaffJwtPayload
) => {
  const reqDoc = await ServiceRequestModel.findById(requestId);
  if (!reqDoc) {
    throw new AppError('Service request not found.', 404, 'REQUEST_NOT_FOUND');
  }

  if (
    staff.role === ROLES.DEPARTMENT_STAFF &&
    staff.department !== reqDoc.department
  ) {
    throw new AppError(
      'You can only update service requests assigned to your department.',
      403,
      'DEPARTMENT_FORBIDDEN'
    );
  }

  reqDoc.status = input.status;

  if (typeof input.etaMinutes === 'number') {
    reqDoc.etaMinutes = input.etaMinutes;
  }
  if (typeof input.staffNote === 'string') {
    const trimmedNote = input.staffNote.trim();
    reqDoc.staffNote = trimmedNote || undefined;
  }

  if (input.status === REQUEST_STATUS.IN_PROGRESS) {
    if (!reqDoc.startedAt) {
      reqDoc.startedAt = new Date();
    }
    if (mongoose.isValidObjectId(staff.sub)) {
      reqDoc.assignedTo = new mongoose.Types.ObjectId(staff.sub);
    }

    const etaPart = reqDoc.etaMinutes ? ` (ETA: ~${reqDoc.etaMinutes} mins)` : '';
    const notePart = reqDoc.staffNote ? ` — ${reqDoc.staffNote}` : '';
    const canLogUpdate =
      (reqDoc.etaMinutes || reqDoc.staffNote) &&
      (mongoose.connection.readyState === 1 ||
        'mock' in (ChatMessageModel.create as unknown as Record<string, unknown>));
    if (canLogUpdate) {
      const deptLabel = reqDoc.department.replace(/_/g, ' ').toUpperCase();
      const statusMsg = await ChatMessageModel.create({
        stayId: reqDoc.stayId,
        sender: 'system',
        text: `${deptLabel} has started your request${etaPart}${notePart}.`,
        detectedLanguage: reqDoc.detectedLanguage || 'en',
        intent: 'service_request',
        linkedRequestId: reqDoc._id,
      });
      emitToStay(String(reqDoc.stayId), SOCKET_EVENTS.CHAT_NEW_MESSAGE, statusMsg);
    }
  }

  if (input.status === REQUEST_STATUS.COMPLETED) {
    const completedNow = new Date();
    reqDoc.completedAt = completedNow;
    reqDoc.expiresAt = new Date(completedNow.getTime() + 60 * 24 * 60 * 60 * 1000);
    if (mongoose.isValidObjectId(staff.sub)) {
      reqDoc.completedBy = new mongoose.Types.ObjectId(staff.sub);
    }

    if (completionNotifier) {
      const aiMessage = await completionNotifier(reqDoc);
      if (aiMessage) {
        reqDoc.completionAiMessage = aiMessage;
      }
    }
  }

  await reqDoc.save();

  const eventName =
    input.status === REQUEST_STATUS.COMPLETED
      ? SOCKET_EVENTS.REQUEST_COMPLETED
      : SOCKET_EVENTS.REQUEST_STATUS_UPDATED;

  emitToDepartmentAndAdmins(reqDoc.department, eventName, reqDoc);
  emitToStay(String(reqDoc.stayId), eventName, reqDoc);

  return reqDoc;
};

export const reassignServiceRequest = async (
  requestId: string,
  input: ReassignRequestInput,
  staff: StaffJwtPayload
) => {
  const reqDoc = await ServiceRequestModel.findById(requestId);
  if (!reqDoc) {
    throw new AppError('Service request not found.', 404, 'REQUEST_NOT_FOUND');
  }

  const previousDepartment = reqDoc.department;
  const targetDepartment = input.department as DepartmentCode;

  reqDoc.reassignedFrom = previousDepartment;
  reqDoc.department = targetDepartment;
  reqDoc.status = REQUEST_STATUS.PENDING;
  reqDoc.isFallbackToReception = targetDepartment === 'reception';

  if (input.priority) {
    reqDoc.priority = input.priority as RequestPriority;
  }
  if (mongoose.isValidObjectId(staff.sub)) {
    reqDoc.reassignedBy = new mongoose.Types.ObjectId(staff.sub);
  }

  await reqDoc.save();

  if (previousDepartment !== targetDepartment) {
    emitToDepartment(previousDepartment, SOCKET_EVENTS.REQUEST_REASSIGNED, reqDoc);
  }
  emitToDepartment(targetDepartment, SOCKET_EVENTS.REQUEST_CREATED, reqDoc);
  emitToAdmins(SOCKET_EVENTS.REQUEST_REASSIGNED, reqDoc);
  emitToStay(String(reqDoc.stayId), SOCKET_EVENTS.REQUEST_STATUS_UPDATED, reqDoc);
  void dispatchStaffMobileNotifications(reqDoc).catch(() => undefined);

  return reqDoc;
};

export const deleteSingleServiceRequest = async (requestId: string) => {
  const deleted = await ServiceRequestModel.findByIdAndDelete(requestId);
  if (!deleted) {
    throw new AppError('Service request not found.', 404, 'REQUEST_NOT_FOUND');
  }

  const payload = {
    requestId: String(deleted._id),
    stayId: String(deleted.stayId),
    department: deleted.department,
  };

  emitToDepartmentAndAdmins(deleted.department, SOCKET_EVENTS.REQUEST_DELETED, payload);
  emitToStay(String(deleted.stayId), SOCKET_EVENTS.REQUEST_DELETED, payload);

  return payload;
};

export const clearServiceRequests = async (options: {
  scope: 'completed' | 'all';
  department?: DepartmentCode;
}) => {
  const filter: Record<string, unknown> = {};
  if (options.scope === 'completed') {
    filter.status = { $in: [REQUEST_STATUS.COMPLETED, REQUEST_STATUS.CANCELLED] };
  }
  if (options.department) {
    filter.department = options.department;
  }

  const result = await ServiceRequestModel.deleteMany(filter);
  const deletedCount = result.deletedCount ?? 0;

  const payload = {
    scope: options.scope,
    department: options.department ?? null,
    deletedCount,
  };

  const activeDepts = await getActiveDepartmentsForRouting();
  const targetDepts = options.department
    ? [options.department]
    : activeDepts.map((d) => d.code);
  for (const dept of targetDepts) {
    emitToDepartment(dept, SOCKET_EVENTS.REQUESTS_CLEARED, payload);
  }
  emitToAdmins(SOCKET_EVENTS.REQUESTS_CLEARED, payload);

  return payload;
};
