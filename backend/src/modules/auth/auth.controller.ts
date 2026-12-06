import { Request, Response } from 'express';
import { AppError, asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  getAuthenticatedProfile,
  inspectGuestQrToken,
  loginStaff,
  registerStaff,
  verifyGuestQrAccess,
} from './auth.service';

export const staffRegisterController = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerStaff(req.body);
  return sendSuccess(res, result, 'Staff account created in MongoDB successfully', 201);
});

export const staffLoginController = asyncHandler(async (req: Request, res: Response) => {
  const result = await loginStaff(req.body);
  return sendSuccess(res, result, 'Staff login successful', 200);
});

export const inspectGuestQrController = asyncHandler(async (req: Request, res: Response) => {
  const result = await inspectGuestQrToken(String(req.params.qrToken));
  return sendSuccess(res, result, 'QR code is valid and active', 200);
});

export const verifyGuestQrController = asyncHandler(async (req: Request, res: Response) => {
  const result = await verifyGuestQrAccess(req.body);
  return sendSuccess(res, result, 'Guest verified successfully', 200);
});

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  const profile = await getAuthenticatedProfile(req.auth);
  return sendSuccess(res, profile, 'Authenticated session retrieved', 200);
});
