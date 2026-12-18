import mongoose from 'mongoose';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAllConnected } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { getSingleHotelConfigDoc } from '../hotels/hotels.service';
import { KnowledgeItemModel } from '../knowledge-base/knowledgebase.model';
import { QRCodeModel } from '../qr-codes/qrcodes.model';
import {
  deleteStaleRoomQrCodesIfConnected,
  ensureRoomQrCodesIfConnected,
} from '../qr-codes/qrcodes.service';
import { RoomModel } from './rooms.model';
import { CreateRoomInput, SaveRoomLayoutInput, UpdateRoomInput } from './rooms.validation';

const sortRoomsNaturally = <T extends { floor: number; roomNumber: string }>(rooms: T[]): T[] =>
  [...rooms].sort((a, b) => {
    if (a.floor !== b.floor) return a.floor - b.floor;
    return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true, sensitivity: 'base' });
  });

const getActiveOccupiedRoomNumbers = async (): Promise<{
  occupiedSet: Set<string>;
  authoritative: boolean;
}> => {
  const canQueryStays =
    mongoose.connection.readyState === 1 ||
    'mock' in (GuestSessionModel.find as unknown as Record<string, unknown>);

  if (!canQueryStays) {
    return { occupiedSet: new Set<string>(), authoritative: false };
  }

  const activeStays = await GuestSessionModel.find({ status: 'active' }).select('roomNumber');
  return {
    occupiedSet: new Set(activeStays.map((s) => s.roomNumber.trim().toLowerCase())),
    authoritative: true,
  };
};

export const listRooms = async (status?: string) => {
  const [rooms, { occupiedSet, authoritative }] = await Promise.all([
    RoomModel.find({ isActive: true }).sort({ floor: 1, roomNumber: 1 }),
    getActiveOccupiedRoomNumbers(),
  ]);

  const synchronized = rooms.map((room) => {
    const obj = room.toObject();
    const key = obj.roomNumber.trim().toLowerCase();
    if (occupiedSet.has(key)) {
      obj.status = 'occupied';
    } else if (authoritative && obj.status === 'occupied') {
      obj.status = 'available';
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
    KnowledgeItemModel.findOne({ category: 'hotel_profile' }).select('totalFloors totalRooms'),
  ]);

  const maxFloorFromRooms = rooms.reduce((max, r) => Math.max(max, r.floor), 0);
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

export const clearRoomLayout = async () => {
  const { occupiedSet } = await getActiveOccupiedRoomNumbers();
  if (occupiedSet.size > 0) {
    const occupiedList = Array.from(occupiedSet).join(', ');
    throw new AppError(
      `Cannot clear hotel floors and rooms while Room(s) ${occupiedList} have an active checked-in guest. Please check out all active stays first.`,
      400,
      'OCCUPIED_ROOM_CANNOT_BE_REMOVED'
    );
  }

  await RoomModel.deleteMany({});
  await deleteStaleRoomQrCodesIfConnected();

  const hotel = await KnowledgeItemModel.findOne({ category: 'hotel_profile' });
  if (hotel) {
    hotel.set('totalFloors', undefined);
    hotel.set('totalRooms', undefined);
    await hotel.save();
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return {
    totalFloors: 0,
    totalRooms: 0,
    rooms: [],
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

  const { occupiedSet } = await getActiveOccupiedRoomNumbers();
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

  // Remove stale rooms that are no longer in the configured hotel layout (active stays already verified above)
  await RoomModel.deleteMany({
    roomNumber: { $nin: incomingNumbers },
  });
  await deleteStaleRoomQrCodesIfConnected(incomingNumbers);

  // Upsert each configured room while preserving active occupied status
  const savedDocs: Array<{ _id?: unknown; roomNumber: string }> = [];
  for (const room of cleanedRooms) {
    const isOccupied = occupiedSet.has(room.roomNumber.toLowerCase());
    const doc = await RoomModel.findOneAndUpdate(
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
    savedDocs.push({ _id: doc?._id, roomNumber: room.roomNumber });
  }

  // Ensure every configured room has its permanent QR code generated in the database
  await ensureRoomQrCodesIfConnected(savedDocs);

  const hotel = await getSingleHotelConfigDoc();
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
  await ensureRoomQrCodesIfConnected([{ _id: created._id, roomNumber: trimmedNumber }]);

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return created;
};

export const updateRoom = async (roomId: string, input: UpdateRoomInput) => {
  const existing = await RoomModel.findById(roomId);
  if (!existing) {
    throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
  }

  if (input.status && input.status !== 'occupied') {
    const { occupiedSet } = await getActiveOccupiedRoomNumbers();
    if (occupiedSet.has(existing.roomNumber.trim().toLowerCase())) {
      throw new AppError(
        `Room ${existing.roomNumber} currently has an active checked-in guest. Please check out or transfer the stay before changing room status.`,
        400,
        'OCCUPIED_ROOM_STATUS_LOCKED'
      );
    }
  }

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

  const { occupiedSet, authoritative } = await getActiveOccupiedRoomNumbers();
  const hasLiveStay = occupiedSet.has(room.roomNumber.trim().toLowerCase());
  if (hasLiveStay || (!authoritative && room.status === 'occupied')) {
    throw new AppError(
      `Room ${room.roomNumber} is currently occupied. Please check out the stay before removing this room.`,
      400,
      'OCCUPIED_ROOM_CANNOT_BE_REMOVED'
    );
  }

  await RoomModel.findByIdAndDelete(roomId);
  if (
    mongoose.connection.readyState === 1 ||
    'mock' in (QRCodeModel.deleteMany as unknown as Record<string, unknown>)
  ) {
    await QRCodeModel.deleteMany({ roomNumber: room.roomNumber });
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    updatedAt: new Date().toISOString(),
  });

  return { roomId: String(room._id), roomNumber: room.roomNumber };
};
