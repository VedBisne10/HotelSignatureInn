import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  getQrCodesForStay,
  getRoomQrCodeByRoomNumber,
  listAllRoomQrCodes,
  regenerateGuestQrCode,
  regenerateRoomQrCodeByRoomNumber,
  revokeSingleGuestQrCode,
} from './qrcodes.service';

export const listRoomQrCodesController = asyncHandler(async (_req: Request, res: Response) => {
  const qrCodes = await listAllRoomQrCodes();
  return sendSuccess(res, qrCodes, 'Room QR codes retrieved successfully');
});

export const getRoomQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const qrCode = await getRoomQrCodeByRoomNumber(String(req.params.roomNumber));
  return sendSuccess(res, qrCode, 'Room QR code retrieved successfully');
});

export const regenerateRoomQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const replacement = await regenerateRoomQrCodeByRoomNumber(String(req.params.roomNumber));
  return sendSuccess(res, replacement, 'Room QR code regenerated successfully');
});

export const getStayQrCodesController = asyncHandler(async (req: Request, res: Response) => {
  const qrCodes = await getQrCodesForStay(String(req.params.stayId));
  return sendSuccess(res, qrCodes, 'Stay QR code retrieved');
});

export const regenerateQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const replacement = await regenerateGuestQrCode(String(req.params.qrId));
  return sendSuccess(res, replacement, 'QR code regenerated successfully');
});

export const revokeQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const revoked = await revokeSingleGuestQrCode(String(req.params.qrId));
  return sendSuccess(res, revoked, 'Room QR code deactivated');
});
