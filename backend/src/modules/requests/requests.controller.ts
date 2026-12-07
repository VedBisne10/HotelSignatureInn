import { Request, Response } from 'express';
import { DepartmentCode } from '../../constants';
import { AppError, asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  clearServiceRequests,
  createManualServiceRequest,
  deleteSingleServiceRequest,
  listServiceRequestsForStaff,
  listStayRequestsForGuest,
  reassignServiceRequest,
  updateServiceRequestStatus,
} from './requests.service';

export const listStaffRequestsController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) {
    throw new AppError('Staff authentication required.', 403, 'STAFF_ONLY');
  }

  const requests = await listServiceRequestsForStaff(req.staff, {
    department: typeof req.query.department === 'string' ? req.query.department : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    roomNumber: typeof req.query.roomNumber === 'string' ? req.query.roomNumber : undefined,
    isFallbackToReception:
      typeof req.query.isFallbackToReception === 'string'
        ? req.query.isFallbackToReception
        : undefined,
  });

  return sendSuccess(res, requests, 'Service requests retrieved');
});

export const listGuestOwnRequestsController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.guest) {
    throw new AppError('Guest session required.', 403, 'GUEST_ONLY');
  }

  const requests = await listStayRequestsForGuest(req.guest.stayId);
  return sendSuccess(res, requests, 'Stay service requests retrieved');
});

export const createManualRequestController = asyncHandler(async (req: Request, res: Response) => {
  const created = await createManualServiceRequest(req.body);
  return sendSuccess(res, created, 'Service request created and routed', 201);
});

export const updateRequestStatusController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) {
    throw new AppError('Staff authentication required.', 403, 'STAFF_ONLY');
  }

  const updated = await updateServiceRequestStatus(
    String(req.params.requestId),
    req.body,
    req.staff
  );
  return sendSuccess(res, updated, 'Service request status updated');
});

export const reassignRequestController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) {
    throw new AppError('Staff authentication required.', 403, 'STAFF_ONLY');
  }

  const reassigned = await reassignServiceRequest(
    String(req.params.requestId),
    req.body,
    req.staff
  );
  return sendSuccess(res, reassigned, 'Service request reassigned to target department');
});

export const deleteRequestController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteSingleServiceRequest(String(req.params.requestId));
  return sendSuccess(res, result, 'Service request deleted');
});

export const clearRequestsController = asyncHandler(async (req: Request, res: Response) => {
  const scope = req.query.scope === 'all' ? 'all' : 'completed';
  const department =
    typeof req.query.department === 'string'
      ? (req.query.department as DepartmentCode)
      : undefined;

  const result = await clearServiceRequests({ scope, department });
  return sendSuccess(res, result, 'Service requests cleared');
});
