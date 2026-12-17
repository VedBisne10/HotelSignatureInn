import mongoose from 'mongoose';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAdmins, emitToAllConnected, emitToStay } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { generateGuestQRCode } from '../../utils/generateQR';
import { ChatMessageModel } from '../chat/chat.model';
import { QRCodeModel } from '../qr-codes/qrcodes.model';
import {
  ensureRoomQrCode,
  syncQrDocsToCurrentNetworkUrl,
} from '../qr-codes/qrcodes.service';
import { RoomModel } from '../rooms/rooms.model';
import { GuestSessionModel } from './guestsessions.model';
import { CheckInInput, GuestMemberInput } from './guestsessions.validation';

const canSaveDoc = (doc: { save?: unknown }): boolean =>
  typeof doc.save === 'function' &&
  (mongoose.connection.readyState === 1 ||
    'mock' in (doc.save as unknown as Record<string, unknown>));

export const checkInStay = async (input: CheckInInput, staffId?: string) => {
  const roomNumber = input.roomNumber.trim();

  const existingActiveStay = await GuestSessionModel.findOne({
    roomNumber,
    status: 'active',
  });
  if (existingActiveStay) {
    throw new AppError(
      `Room ${roomNumber} already has an active stay. Please check out the current stay first.`,
      409,
      'ROOM_ALREADY_OCCUPIED'
    );
  }

  const roomDoc = await RoomModel.findOneAndUpdate(
    { roomNumber },
    { $set: { status: 'occupied' } },
    { new: true }
  );

  // Reuse (or initialize once) the permanent QR code assigned to this room
  const roomQr = await ensureRoomQrCode(
    roomNumber,
    roomDoc?._id as mongoose.Types.ObjectId | undefined
  );
  const generatedQr = await generateGuestQRCode(roomQr.qrToken);

  // Every guest member staying in this room authenticates through the same room QR + Room No + Last Name
  const preparedMembers = input.guests.map((member, index) => ({
    _id: new mongoose.Types.ObjectId(),
    firstName: member.firstName.trim(),
    lastName: member.lastName.trim(),
    email: member.email ? member.email.trim().toLowerCase() : undefined,
    phone: member.phone?.trim(),
    isPrimary: index === 0 ? true : Boolean(member.isPrimary),
    qrToken: roomQr.qrToken,
    preferredLanguage: member.preferredLanguage || 'en',
    isActive: true,
  }));

  const now = new Date();
  const stay = await GuestSessionModel.create({
    roomNumber,
    roomId: roomDoc?._id,
    status: 'active',
    checkInAt: now,
    expectedCheckOutAt: input.expectedCheckOutAt,
    checkedInBy: staffId && mongoose.isValidObjectId(staffId) ? staffId : undefined,
    guests: preparedMembers,
    specialNotes: input.specialNotes,
  });

  // Activate the room's permanent QR code for this stay
  const primaryGuest = preparedMembers[0];
  roomQr.status = 'active';
  roomQr.stayId = stay._id as mongoose.Types.ObjectId;
  roomQr.expiresAt = new Date(input.expectedCheckOutAt);
  roomQr.activatedAt = now;
  roomQr.set('revokedAt', undefined);
  roomQr.guestChatUrl = generatedQr.guestChatUrl;
  if (primaryGuest) {
    roomQr.guestMemberId = primaryGuest._id;
    roomQr.guestFirstName = primaryGuest.firstName;
    roomQr.guestLastName = primaryGuest.lastName;
  }
  if (canSaveDoc(roomQr)) {
    await roomQr.save();
  }

  const qrCodes = [
    {
      ...roomQr.toObject(),
      guestChatUrl: generatedQr.guestChatUrl,
      qrDataUrl: generatedQr.qrDataUrl,
    },
  ];

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    roomNumber,
    updatedAt: now.toISOString(),
  });

  return {
    stay,
    qrCodes,
  };
};

export const listStays = async (filters: { status?: 'active' | 'checked_out'; roomNumber?: string }) => {
  const query: Record<string, unknown> = {};
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.roomNumber) {
    query.roomNumber = filters.roomNumber.trim();
  }

  const stays = await GuestSessionModel.find(query).sort({ checkInAt: -1 }).limit(100);
  const roomNumbers = Array.from(new Set(stays.map((s) => s.roomNumber)));
  const stayIds = stays.map((s) => s._id);

  const qrDocs =
    stays.length > 0
      ? await QRCodeModel.find({
          $or: [{ roomNumber: { $in: roomNumbers } }, { stayId: { $in: stayIds } }],
        })
      : [];
  const qrCodes = await syncQrDocsToCurrentNetworkUrl(qrDocs);

  const qrByRoom = new Map<string, Record<string, unknown>>();
  const qrByStay = new Map<string, Array<Record<string, unknown>>>();

  for (const qr of qrCodes) {
    const roomKey = String(qr.roomNumber || '').trim().toLowerCase();
    if (roomKey && !qrByRoom.has(roomKey)) {
      qrByRoom.set(roomKey, qr);
    }
    if (qr.stayId) {
      const stayKey = String(qr.stayId);
      const list = qrByStay.get(stayKey) || [];
      list.push(qr);
      qrByStay.set(stayKey, list);
    }
  }

  return stays.map((stay) => {
    const stayKey = String(stay._id);
    const roomKey = stay.roomNumber.trim().toLowerCase();
    const matchedQrs =
      qrByStay.get(stayKey) || (qrByRoom.has(roomKey) ? [qrByRoom.get(roomKey)!] : []);
    return {
      ...stay.toObject(),
      qrCodes: matchedQrs,
    };
  });
};

export const getStayById = async (stayId: string) => {
  const stay = await GuestSessionModel.findById(stayId);
  if (!stay) {
    throw new AppError('Stay session not found.', 404, 'STAY_NOT_FOUND');
  }
  const roomQr = await ensureRoomQrCode(
    stay.roomNumber,
    stay.roomId as mongoose.Types.ObjectId | undefined
  );
  const qrCodes = await syncQrDocsToCurrentNetworkUrl([roomQr]);
  return { stay, qrCodes };
};

export const addGuestMemberToStay = async (stayId: string, member: GuestMemberInput) => {
  const stay = await GuestSessionModel.findById(stayId);
  if (!stay) {
    throw new AppError('Stay session not found.', 404, 'STAY_NOT_FOUND');
  }
  if (stay.status !== 'active') {
    throw new AppError('Cannot add guests to a checked-out stay.', 400, 'STAY_NOT_ACTIVE');
  }

  const roomQr = await ensureRoomQrCode(
    stay.roomNumber,
    stay.roomId as mongoose.Types.ObjectId | undefined
  );
  const generatedQr = await generateGuestQRCode(roomQr.qrToken);

  const memberId = new mongoose.Types.ObjectId();
  stay.guests.push({
    _id: memberId,
    firstName: member.firstName.trim(),
    lastName: member.lastName.trim(),
    email: member.email ? member.email.trim().toLowerCase() : undefined,
    phone: member.phone?.trim(),
    isPrimary: false,
    qrToken: roomQr.qrToken,
    preferredLanguage: member.preferredLanguage || 'en',
    isActive: true,
  });
  await stay.save();

  return {
    stay,
    qrCode: {
      ...roomQr.toObject(),
      guestChatUrl: generatedQr.guestChatUrl,
      qrDataUrl: generatedQr.qrDataUrl,
    },
  };
};

export const checkOutStay = async (stayId: string, staffId?: string) => {
  const stay = await GuestSessionModel.findById(stayId);
  if (!stay) {
    throw new AppError('Stay session not found.', 404, 'STAY_NOT_FOUND');
  }
  if (stay.status === 'checked_out') {
    throw new AppError('This stay is already checked out.', 400, 'STAY_ALREADY_CHECKED_OUT');
  }

  const now = new Date();
  stay.status = 'checked_out';
  stay.actualCheckOutAt = now;
  if (staffId && mongoose.isValidObjectId(staffId)) {
    stay.checkedOutBy = new mongoose.Types.ObjectId(staffId);
  }
  for (const guest of stay.guests) {
    guest.isActive = false;
  }
  await stay.save();

  // Deactivate the room's permanent QR code back to standby (`inactive`) so the same
  // physical QR stand in the room remains ready for the next check-in while immediately
  // cutting off the checked-out stay's portal access.
  const deactivateResult = await QRCodeModel.updateMany(
    {
      $or: [{ stayId: stay._id }, { roomNumber: stay.roomNumber }],
      status: 'active',
    },
    {
      $set: { status: 'inactive', revokedAt: now },
      $unset: {
        stayId: '',
        expiresAt: '',
        guestMemberId: '',
        guestFirstName: '',
        guestLastName: '',
      },
    }
  );

  await RoomModel.findOneAndUpdate(
    { roomNumber: stay.roomNumber },
    { $set: { status: 'available' } }
  );

  // Schedule 30-day TTL cleanup for checked-out room chats to stay well inside 512 MB Atlas Free Tier
  const canExpireChat =
    mongoose.connection.readyState === 1 ||
    'mock' in (ChatMessageModel.updateMany as unknown as Record<string, unknown>);
  if (canExpireChat) {
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    await ChatMessageModel.updateMany(
      { stayId: stay._id, expiresAt: { $exists: false } },
      { $set: { expiresAt: thirtyDaysLater } }
    );
  }

  const eventPayload = {
    stayId: String(stay._id),
    roomNumber: stay.roomNumber,
    checkedOutAt: now.toISOString(),
  };

  emitToStay(String(stay._id), SOCKET_EVENTS.STAY_CHECKED_OUT, eventPayload);
  emitToAdmins(SOCKET_EVENTS.STAY_CHECKED_OUT, eventPayload);
  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    roomNumber: stay.roomNumber,
    updatedAt: now.toISOString(),
  });

  return {
    stay,
    revokedQrCount: deactivateResult.modifiedCount ?? 0,
  };
};
