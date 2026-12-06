import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { createRoom, listRooms, updateRoom } from './rooms.service';

export const listRoomsController = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const rooms = await listRooms(status);
  return sendSuccess(res, rooms, 'Rooms retrieved successfully');
});

export const createRoomController = asyncHandler(async (req: Request, res: Response) => {
  const room = await createRoom(req.body);
  return sendSuccess(res, room, 'Room created successfully', 201);
});

export const updateRoomController = asyncHandler(async (req: Request, res: Response) => {
  const room = await updateRoom(String(req.params.roomId), req.body);
  return sendSuccess(res, room, 'Room updated successfully');
});
