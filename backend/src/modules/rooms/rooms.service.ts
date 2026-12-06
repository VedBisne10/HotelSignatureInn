import { AppError } from '../../utils/apiResponse';
import { RoomModel } from './rooms.model';
import { CreateRoomInput, UpdateRoomInput } from './rooms.validation';

export const listRooms = async (status?: string) => {
  const filter: Record<string, unknown> = { isActive: true };
  if (status) {
    filter.status = status;
  }
  return RoomModel.find(filter).sort({ floor: 1, roomNumber: 1 });
};

export const createRoom = async (input: CreateRoomInput) => {
  const existing = await RoomModel.findOne({ roomNumber: input.roomNumber.trim() });
  if (existing) {
    throw new AppError(`Room ${input.roomNumber} already exists.`, 409, 'DUPLICATE_ROOM');
  }
  return RoomModel.create(input);
};

export const updateRoom = async (roomId: string, input: UpdateRoomInput) => {
  const updated = await RoomModel.findByIdAndUpdate(roomId, input, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
  }
  return updated;
};
