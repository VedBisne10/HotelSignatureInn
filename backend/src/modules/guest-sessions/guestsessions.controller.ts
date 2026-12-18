import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  addGuestMemberToStay,
  checkInStay,
  checkOutStay,
  extendStay,
  getStayById,
  listStays,
  transferStayRoom,
} from './guestsessions.service';

export const checkInStayController = asyncHandler(async (req: Request, res: Response) => {
  const result = await checkInStay(req.body, req.staff?.sub);
  return sendSuccess(
    res,
    result,
    'Guest stay checked in and unique QR codes generated',
    201
  );
});

export const listStaysController = asyncHandler(async (req: Request, res: Response) => {
  const status =
    req.query.status === 'active' || req.query.status === 'checked_out'
      ? req.query.status
      : undefined;
  const roomNumber =
    typeof req.query.roomNumber === 'string' ? req.query.roomNumber : undefined;

  const stays = await listStays({ status, roomNumber });
  return sendSuccess(res, stays, 'Guest stays retrieved');
});

export const getStayByIdController = asyncHandler(async (req: Request, res: Response) => {
  const result = await getStayById(String(req.params.stayId));
  return sendSuccess(res, result, 'Stay details retrieved');
});

export const addGuestMemberController = asyncHandler(async (req: Request, res: Response) => {
  const result = await addGuestMemberToStay(String(req.params.stayId), req.body);
  return sendSuccess(res, result, 'Additional guest added and QR code generated', 201);
});

export const checkOutStayController = asyncHandler(async (req: Request, res: Response) => {
  const result = await checkOutStay(String(req.params.stayId), req.staff?.sub);
  return sendSuccess(res, result, 'Stay checked out and all QR codes revoked');
});

export const extendStayController = asyncHandler(async (req: Request, res: Response) => {
  const result = await extendStay(String(req.params.stayId), req.body);
  return sendSuccess(res, result, 'Stay extended successfully');
});

export const transferStayRoomController = asyncHandler(async (req: Request, res: Response) => {
  const result = await transferStayRoom(String(req.params.stayId), req.body);
  return sendSuccess(res, result, 'Room transferred and QR codes updated successfully');
});
