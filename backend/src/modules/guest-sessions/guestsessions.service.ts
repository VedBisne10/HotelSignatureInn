import mongoose from 'mongoose';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAdmins, emitToAllConnected, emitToStay } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { generateGuestQRCode } from '../../utils/generateQR';
import { generateSecureQrToken } from '../../utils/generateToken';
import { QRCodeModel } from '../qr-codes/qrcodes.model';
import { syncQrDocsToCurrentNetworkUrl } from '../qr-codes/qrcodes.service';
import { RoomModel } from '../rooms/rooms.model';
import { GuestSessionModel } from './guestsessions.model';
import { CheckInInput, GuestMemberInput } from './guestsessions.validation';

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

  // Build per-member subdocuments and generated QR payloads
  const preparedMembers = await Promise.all(
    input.guests.map(async (member, index) => {
      const memberId = new mongoose.Types.ObjectId();
      const qrToken = generateSecureQrToken();
      const generatedQr = await generateGuestQRCode(qrToken);

      return {
        subdoc: {
          _id: memberId,
          firstName: member.firstName.trim(),
          lastName: member.lastName.trim(),
          email: member.email ? member.email.trim().toLowerCase() : undefined,
          phone: member.phone?.trim(),
          isPrimary: index === 0 ? true : Boolean(member.isPrimary),
          qrToken,
          preferredLanguage: member.preferredLanguage || 'en',
          isActive: true,
        },
        qr: generatedQr,
      };
    })
  );

  const stay = await GuestSessionModel.create({
    roomNumber,
    roomId: roomDoc?._id,
    status: 'active',
    checkInAt: new Date(),
    expectedCheckOutAt: input.expectedCheckOutAt,
    checkedInBy: staffId && mongoose.isValidObjectId(staffId) ? staffId : undefined,
    guests: preparedMembers.map((m) => m.subdoc),
    specialNotes: input.specialNotes,
  });

  const qrRecordsToInsert = preparedMembers.map(({ subdoc, qr }) => ({
    qrToken: qr.qrToken,
    stayId: stay._id,
    guestMemberId: subdoc._id,
    roomNumber,
    guestFirstName: subdoc.firstName,
    guestLastName: subdoc.lastName,
    guestChatUrl: qr.guestChatUrl,
    qrDataUrl: qr.qrDataUrl,
    status: 'active' as const,
    expiresAt: input.expectedCheckOutAt,
  }));

  const qrCodes = await QRCodeModel.insertMany(qrRecordsToInsert);

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'rooms',
    roomNumber,
    updatedAt: new Date().toISOString(),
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
  const stayIds = stays.map((s) => s._id);

  const qrCodes = await syncQrDocsToCurrentNetworkUrl(
    await QRCodeModel.find({ stayId: { $in: stayIds } })
  );
  const qrByStay = new Map<string, typeof qrCodes>();
  for (const qr of qrCodes) {
    const key = String(qr.stayId);
    const list = qrByStay.get(key) || [];
    list.push(qr);
    qrByStay.set(key, list);
  }

  return stays.map((stay) => ({
    ...stay.toObject(),
    qrCodes: qrByStay.get(String(stay._id)) || [],
  }));
};

export const getStayById = async (stayId: string) => {
  const stay = await GuestSessionModel.findById(stayId);
  if (!stay) {
    throw new AppError('Stay session not found.', 404, 'STAY_NOT_FOUND');
  }
  const qrCodes = await syncQrDocsToCurrentNetworkUrl(
    await QRCodeModel.find({ stayId: stay._id })
  );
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

  const memberId = new mongoose.Types.ObjectId();
  const qrToken = generateSecureQrToken();
  const generatedQr = await generateGuestQRCode(qrToken);

  stay.guests.push({
    _id: memberId,
    firstName: member.firstName.trim(),
    lastName: member.lastName.trim(),
    email: member.email ? member.email.trim().toLowerCase() : undefined,
    phone: member.phone?.trim(),
    isPrimary: false,
    qrToken,
    preferredLanguage: member.preferredLanguage || 'en',
    isActive: true,
  });
  await stay.save();

  const qrCode = await QRCodeModel.create({
    qrToken,
    stayId: stay._id,
    guestMemberId: memberId,
    roomNumber: stay.roomNumber,
    guestFirstName: member.firstName.trim(),
    guestLastName: member.lastName.trim(),
    guestChatUrl: generatedQr.guestChatUrl,
    qrDataUrl: generatedQr.qrDataUrl,
    status: 'active',
    expiresAt: stay.expectedCheckOutAt,
  });

  return { stay, qrCode };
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

  const revokeResult = await QRCodeModel.updateMany(
    { stayId: stay._id, status: 'active' },
    { $set: { status: 'revoked', revokedAt: now } }
  );

  await RoomModel.findOneAndUpdate(
    { roomNumber: stay.roomNumber },
    { $set: { status: 'available' } }
  );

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
    revokedQrCount: revokeResult.modifiedCount ?? 0,
  };
};
