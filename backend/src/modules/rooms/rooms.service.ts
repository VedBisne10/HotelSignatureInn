import mongoose from 'mongoose';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAllConnected } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { HotelModel } from '../hotels/hotels.model';
import { getHotelProfile } from '../hotels/hotels.service';
import { RoomModel } from './rooms.model';
import { CreateRoomInput, SaveRoomLayoutInput, UpdateRoomInput } from './rooms.validation';

const sortRoomsNaturally = <T extends { floor: number; roomNumber: string }>(rooms: T[]): T[] =>
  [...rooms].sort((a, b) => {
    if (a.floor !== b.floor) return a.floor - b.floor;
    return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true, sensitivity: 'base' });
  });

const getActiveOccupiedRoomNumbers = async (): Promise<Set<string>> => {
  const canQueryStays =
    mongoose.connection.readyState === 1 ||
    'mock' in (GuestSessionModel.find as unknown as Record<string, unknown>);

  if (!canQueryStays) {
    return new Set<string>();
  }

  const activeStays = await GuestSessionModel.find({ status: 'active' }).select('roomNumber');
  return new Set(activeStays.map((s) => s.roomNumber.trim().toLowerCase()));
};

export const listRooms = async (status?: string) => {
  const filter: Record<string, unknown> = { isActive: true };
  if (status) {
    filter.status = status;
  }

  const [rooms, occupiedSet] = await Promise.all([
    RoomModel.find(filter).sort({ floor: 1, roomNumber: 1 }),
    getActiveOccupiedRoomNumbers(),
  ]);

  const synchronized = rooms.map((room) => {
    const obj = room.toObject();
    if (occupiedSet.has(obj.roomNumber.trim().toLowerCase())) {
      obj.status = 'occupied';
    }
    return obj;
  });

  const filtered = status
    ? synchronized.filter((r) => r.status === status)
    : synchronized;

  return sortRoomsNaturally(filtered);
};

export const getRoomLayout = async () => {
  const [rooms, hotel] = await Promise.all([
    listRooms(),
    HotelModel.findOne({ isActive: true }).select('totalFloors totalRooms'),
  ]);

  const maxFloorFromRooms = rooms.reduce((max, r) => Math.max(max, r.floor), 1);
  const totalFloors = hotel?.totalFloors && hotel.totalFloors >= 1
    ? Math.max(hotel.totalFloors, maxFloorFromRooms)
    : maxFloorFromRooms;
  const totalRooms = hotel?.totalRooms && hotel.totalRooms >= 1
    ? hotel.totalRooms
    : rooms.length;

  return {
    totalFloors,
    totalRooms,
    rooms,
  };
};

export const saveRoomLayout = async (input: SaveRoomLayoutInput) => {
  const seenNumbers = new Map<string, string>();
  const cleanedRooms = input.rooms.map((room) => {
    const trimmed = room.roomNumber.trim();
    const key = trimmed.toLowerCase();
    if (seenNumbers.has(key)) {
      throw new AppError(
        `Duplicate room number "${trimmed}". Every room must have a unique number.`,
        400,
        'DUPLICATE_ROOM_NUMBER'
      );
    }
    seenNumbers.set(key, trimmed);
    return {
      roomNumber: trimmed,
      floor: room.floor,
      roomType: room.roomType,
      capacity: room.capacity ?? 2,
    };
  });

  const occupiedSet = await getActiveOccupiedRoomNumbers();
  for (const occupiedRoom of occupiedSet) {
    if (!seenNumbers.has(occupiedRoom)) {
      throw new AppError(
        `Cannot remove Room "${occupiedRoom}" while a guest is actively checked in. Please check out that stay first.`,
        400,
        'OCCUPIED_ROOM_CANNOT_BE_REMOVED'
      );
    }
  }

  const incomingNumbers = cleanedRooms.map((r) => r.roomNumber);

  // Remove stale unoccupied rooms that are no longer in the configured hotel layout
  await RoomModel.deleteMany({
    roomNumber: { $nin: incomingNumbers },
    status: { $ne: 'occupied' },
  });

  // Upsert each configured room while preserving active occupied status
  for (const room of cleanedRooms) {
    const isOccupied = occupiedSet.has(room.roomNumber.toLowerCase());
    await RoomModel.findOneAndUpdate(
      { roomNumber: room.roomNumber },
      {
        $set: {
          floor: room.floor,
          roomType: room.roomType,
          capacity: room.capacity,
          isActive: true,
          ...(isOccupied ? { status: 'occupied' } : {}),
        },
        $setOnInsert: {
          status: 'available',
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
  }

  const hotel = await getHotelProfile();
  hotel.totalFloors = input.totalFloors;
  hotel.totalRooms = cleanedRooms.length;
  await hotel.save();

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return getRoomLayout();
};

export const createRoom = async (input: CreateRoomInput) => {
  const trimmedNumber = input.roomNumber.trim();
  const existing = await RoomModel.findOne({ roomNumber: trimmedNumber });
  if (existing) {
    throw new AppError(`Room ${trimmedNumber} already exists.`, 409, 'DUPLICATE_ROOM');
  }
  const created = await RoomModel.create({ ...input, roomNumber: trimmedNumber });

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return created;
};

export const updateRoom = async (roomId: string, input: UpdateRoomInput) => {
  const updated = await RoomModel.findByIdAndUpdate(roomId, input, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return updated;
};

export const deleteRoom = async (roomId: string) => {
  const room = await RoomModel.findById(roomId);
  if (!room) {
    throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
  }

  const occupiedSet = await getActiveOccupiedRoomNumbers();
  if (room.status === 'occupied' || occupiedSet.has(room.roomNumber.trim().toLowerCase())) {
    throw new AppError(
      `Room ${room.roomNumber} is currently occupied. Please check out the stay before removing this room.`,
      400,
      'OCCUPIED_ROOM_CANNOT_BE_REMOVED'
    );
  }

  await RoomModel.findByIdAndDelete(roomId);

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return { roomId: String(room._id), roomNumber: room.roomNumber };
};
