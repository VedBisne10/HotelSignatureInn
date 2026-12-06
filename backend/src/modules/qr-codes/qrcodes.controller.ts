import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  getQrCodesForStay,
  regenerateGuestQrCode,
  revokeSingleGuestQrCode,
} from './qrcodes.service';

export const getStayQrCodesController = asyncHandler(async (req: Request, res: Response) => {
  const qrCodes = await getQrCodesForStay(String(req.params.stayId));
  return sendSuccess(res, qrCodes, 'Stay QR codes retrieved');
});

export const regenerateQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const replacement = await regenerateGuestQrCode(String(req.params.qrId));
  return sendSuccess(res, replacement, 'QR code regenerated successfully', 201);
});

export const revokeQrCodeController = asyncHandler(async (req: Request, res: Response) => {
  const revoked = await revokeSingleGuestQrCode(String(req.params.qrId));
  return sendSuccess(res, revoked, 'QR code revoked');
});
