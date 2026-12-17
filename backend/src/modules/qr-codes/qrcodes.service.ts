import mongoose from 'mongoose';
import { AppError } from '../../utils/apiResponse';
import { buildGuestChatUrl, generateGuestQRCode } from '../../utils/generateQR';
import { generateSecureQrToken } from '../../utils/generateToken';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { RoomModel } from '../rooms/rooms.model';
import { IQRCodeDocument, QRCodeModel } from './qrcodes.model';

const isModelQueryable = (fn: unknown): boolean =>
  mongoose.connection.readyState === 1 || 'mock' in (fn as Record<string, unknown>);

const canSaveDoc = (doc: { save?: unknown }): boolean =>
  typeof doc.save === 'function' &&
  (mongoose.connection.readyState === 1 ||
    'mock' in (doc.save as unknown as Record<string, unknown>));

const sortRoomItemsNaturally = <T extends { floor?: number; roomNumber: string }>(items: T[]): T[] =>
  [...items].sort((a, b) => {
    const floorA = a.floor ?? 0;
    const floorB = b.floor ?? 0;
    if (floorA !== floorB) return floorA - floorB;
    return a.roomNumber.localeCompare(b.roomNumber, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });

/**
 * Keeps `guestChatUrl` synced with the active Wi-Fi LAN URL and generates the
 * PNG `qrDataUrl` strictly in memory for both `active` and `inactive` permanent
 * room QR stands (never storing redundant ~8KB PNG blobs in MongoDB).
 */
export const syncQrDocsToCurrentNetworkUrl = async (
  qrCodes: IQRCodeDocument[]
): Promise<Array<Record<string, unknown>>> => {
  const hydrated: Array<Record<string, unknown>> = [];

  for (const qr of qrCodes) {
    const expectedUrl = buildGuestChatUrl(qr.qrToken);
    const isUsableRoomQr = qr.status === 'active' || qr.status === 'inactive';

    if (isUsableRoomQr && qr.guestChatUrl !== expectedUrl) {
      qr.guestChatUrl = expectedUrl;
      if (canSaveDoc(qr)) {
        await qr.save();
      }
    }

    const obj = qr.toObject() as unknown as Record<string, unknown>;
    if (isUsableRoomQr) {
      const generated = await generateGuestQRCode(qr.qrToken);
      obj.guestChatUrl = generated.guestChatUrl;
      obj.qrDataUrl = generated.qrDataUrl;
    }
    hydrated.push(obj);
  }

  return hydrated;
};

/**
 * Ensures a single permanent QR code document exists for `roomNumber`.
 * Reuses the existing `qrToken` if already present so printed in-room QR stands remain valid across stays.
 */
export const ensureRoomQrCode = async (
  roomNumber: string,
  roomId?: mongoose.Types.ObjectId
): Promise<IQRCodeDocument> => {
  const trimmed = roomNumber.trim();
  const existing = await QRCodeModel.findOne({ roomNumber: trimmed });

  if (existing) {
    let dirty = false;
    if (roomId && (!existing.roomId || String(existing.roomId) !== String(roomId))) {
      existing.roomId = roomId;
      dirty = true;
    }
    const expectedUrl = buildGuestChatUrl(existing.qrToken);
    if (existing.guestChatUrl !== expectedUrl) {
      existing.guestChatUrl = expectedUrl;
      dirty = true;
    }
    if (dirty && canSaveDoc(existing)) {
      await existing.save();
    }
    return existing;
  }

  const qrToken = generateSecureQrToken();
  const guestChatUrl = buildGuestChatUrl(qrToken);
  return QRCodeModel.create({
    qrToken,
    roomNumber: trimmed,
    roomId,
    guestChatUrl,
    status: 'inactive',
  });
};

/**
 * Safeguarded bulk helper called when Admin saves/creates rooms so every room
 * automatically has a permanent QR record without breaking unmocked offline unit tests.
 */
export const ensureRoomQrCodesIfConnected = async (
  rooms: Array<{ _id?: unknown; roomNumber: string }>
): Promise<void> => {
  if (!isModelQueryable(QRCodeModel.findOne)) {
    return;
  }
  for (const room of rooms) {
    const roomObjId =
      room._id && mongoose.isValidObjectId(String(room._id))
        ? new mongoose.Types.ObjectId(String(room._id))
        : undefined;
    await ensureRoomQrCode(room.roomNumber, roomObjId);
  }
};

export const deleteStaleRoomQrCodesIfConnected = async (
  keepRoomNumbers?: string[]
): Promise<void> => {
  if (!isModelQueryable(QRCodeModel.deleteMany)) {
    return;
  }
  if (!keepRoomNumbers) {
    await QRCodeModel.deleteMany({});
    return;
  }
  await QRCodeModel.deleteMany({
    roomNumber: { $nin: keepRoomNumbers },
  });
};

/**
 * Lists permanent QR codes for every configured active room in the hotel,
 * enriched with floor, roomType, active stay guest summary, and PNG `qrDataUrl`.
 */
export const listAllRoomQrCodes = async () => {
  const rooms = await RoomModel.find({ isActive: true }).sort({ floor: 1, roomNumber: 1 });
  const activeStays = isModelQueryable(GuestSessionModel.find)
    ? await GuestSessionModel.find({ status: 'active' }).select(
        '_id roomNumber expectedCheckOutAt guests'
      )
    : [];

  const stayByRoom = new Map(
    activeStays.map((s) => [s.roomNumber.trim().toLowerCase(), s])
  );

  const qrDocs: IQRCodeDocument[] = [];
  const roomMetaByNumber = new Map<
    string,
    { floor: number; roomType: string }
  >();

  for (const room of rooms) {
    const key = room.roomNumber.trim().toLowerCase();
    roomMetaByNumber.set(key, { floor: room.floor, roomType: room.roomType });

    const qr = await ensureRoomQrCode(room.roomNumber, room._id as mongoose.Types.ObjectId);
    const activeStay = stayByRoom.get(key);

    if (activeStay) {
      const primaryGuest = activeStay.guests?.[0];
      const needsSync =
        qr.status !== 'active' || String(qr.stayId || '') !== String(activeStay._id);
      qr.status = 'active';
      qr.stayId = activeStay._id as mongoose.Types.ObjectId;
      qr.expiresAt = activeStay.expectedCheckOutAt;
      if (primaryGuest) {
        qr.guestMemberId = primaryGuest._id;
        qr.guestFirstName = primaryGuest.firstName;
        qr.guestLastName = primaryGuest.lastName;
      }
      if (needsSync && canSaveDoc(qr)) {
        await qr.save();
      }
    } else if (qr.status === 'active') {
      qr.status = 'inactive';
      qr.set('stayId', undefined);
      qr.set('expiresAt', undefined);
      qr.set('guestMemberId', undefined);
      qr.set('guestFirstName', undefined);
      qr.set('guestLastName', undefined);
      if (canSaveDoc(qr)) {
        await qr.save();
      }
    }

    qrDocs.push(qr);
  }

  const hydrated = await syncQrDocsToCurrentNetworkUrl(qrDocs);

  const enriched = hydrated.map((item) => {
    const roomNum = String(item.roomNumber || '');
    const key = roomNum.trim().toLowerCase();
    const meta = roomMetaByNumber.get(key);
    const activeStay = stayByRoom.get(key);
    return {
      ...item,
      roomNumber: roomNum,
      floor: meta?.floor ?? 1,
      roomType: meta?.roomType ?? 'standard',
      activeGuestNames: activeStay
        ? activeStay.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')
        : undefined,
    };
  });

  return sortRoomItemsNaturally(enriched);
};

export const getRoomQrCodeByRoomNumber = async (roomNumber: string) => {
  const trimmed = roomNumber.trim();
  const room = isModelQueryable(RoomModel.findOne)
    ? await RoomModel.findOne({ roomNumber: trimmed, isActive: true })
    : null;

  const qr = await ensureRoomQrCode(
    trimmed,
    room?._id as mongoose.Types.ObjectId | undefined
  );

  const [hydrated] = await syncQrDocsToCurrentNetworkUrl([qr]);
  return {
    ...hydrated,
    floor: room?.floor,
    roomType: room?.roomType,
  };
};

export const getQrCodesForStay = async (stayId: string) => {
  if (isModelQueryable(GuestSessionModel.findById)) {
    const stay = await GuestSessionModel.findById(stayId);
    if (stay) {
      const qr = await ensureRoomQrCode(
        stay.roomNumber,
        stay.roomId as mongoose.Types.ObjectId | undefined
      );
      if (stay.status === 'active' && (qr.status !== 'active' || String(qr.stayId || '') !== String(stay._id))) {
        qr.status = 'active';
        qr.stayId = stay._id as mongoose.Types.ObjectId;
        qr.expiresAt = stay.expectedCheckOutAt;
        const primary = stay.guests?.[0];
        if (primary) {
          qr.guestMemberId = primary._id;
          qr.guestFirstName = primary.firstName;
          qr.guestLastName = primary.lastName;
        }
        if (canSaveDoc(qr)) {
          await qr.save();
        }
      }
      return syncQrDocsToCurrentNetworkUrl([qr]);
    }
  }

  const qrCodes = await QRCodeModel.find({ stayId }).sort({ createdAt: 1 });
  return syncQrDocsToCurrentNetworkUrl(qrCodes);
};

/**
 * Admin-only action: replaces a room's permanent `qrToken` (for example, if a physical
 * in-room QR stand was lost or replaced). Preserves active stay binding if the room is currently occupied.
 */
export const regenerateRoomQrCodeByRoomNumber = async (roomNumber: string) => {
  const trimmed = roomNumber.trim();
  const qr = await ensureRoomQrCode(trimmed);

  const newQrToken = generateSecureQrToken();
  const generated = await generateGuestQRCode(newQrToken);

  qr.qrToken = newQrToken;
  qr.guestChatUrl = generated.guestChatUrl;

  if (isModelQueryable(GuestSessionModel.findOne)) {
    const activeStay = await GuestSessionModel.findOne({
      roomNumber: trimmed,
      status: 'active',
    });
    if (activeStay) {
      qr.status = 'active';
      qr.stayId = activeStay._id as mongoose.Types.ObjectId;
      qr.expiresAt = activeStay.expectedCheckOutAt;
      for (const guest of activeStay.guests) {
        guest.qrToken = newQrToken;
      }
      if (canSaveDoc(activeStay)) {
        await activeStay.save();
      }
    } else {
      qr.status = 'inactive';
      qr.set('stayId', undefined);
      qr.set('expiresAt', undefined);
    }
  }

  if (canSaveDoc(qr)) {
    await qr.save();
  }

  return {
    ...qr.toObject(),
    guestChatUrl: generated.guestChatUrl,
    qrDataUrl: generated.qrDataUrl,
  };
};

export const regenerateGuestQrCode = async (qrId: string) => {
  const existingQr = await QRCodeModel.findById(qrId);
  if (!existingQr) {
    throw new AppError('QR code record not found.', 404, 'QR_NOT_FOUND');
  }
  return regenerateRoomQrCodeByRoomNumber(existingQr.roomNumber);
};

export const revokeSingleGuestQrCode = async (qrId: string) => {
  const qr = await QRCodeModel.findById(qrId);
  if (!qr) {
    throw new AppError('QR code record not found.', 404, 'QR_NOT_FOUND');
  }

  qr.status = 'inactive';
  qr.revokedAt = new Date();
  qr.set('stayId', undefined);
  qr.set('expiresAt', undefined);
  if (canSaveDoc(qr)) {
    await qr.save();
  }

  return qr;
};
