import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  clearRoomLayout,
  createRoom,
  deleteRoom,
  getRoomLayout,
  listRooms,
  saveRoomLayout,
  updateRoom,
} from './rooms.service';

export const listRoomsController = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const rooms = await listRooms(status);
  return sendSuccess(res, rooms, 'Rooms retrieved successfully');
});

export const getRoomLayoutController = asyncHandler(async (_req: Request, res: Response) => {
  const layout = await getRoomLayout();
  return sendSuccess(res, layout, 'Room layout retrieved successfully');
});

export const saveRoomLayoutController = asyncHandler(async (req: Request, res: Response) => {
  const layout = await saveRoomLayout(req.body);
  return sendSuccess(res, layout, 'Hotel floors and rooms saved successfully');
});

export const clearRoomLayoutController = asyncHandler(async (_req: Request, res: Response) => {
  const layout = await clearRoomLayout();
  return sendSuccess(res, layout, 'Hotel floors and rooms cleared successfully');
});

export const createRoomController = asyncHandler(async (req: Request, res: Response) => {
  const room = await createRoom(req.body);
  return sendSuccess(res, room, 'Room created successfully', 201);
});

export const updateRoomController = asyncHandler(async (req: Request, res: Response) => {
  const room = await updateRoom(String(req.params.roomId), req.body);
  return sendSuccess(res, room, 'Room updated successfully');
});

export const deleteRoomController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteRoom(String(req.params.roomId));
  return sendSuccess(res, result, 'Room deleted successfully');
});
