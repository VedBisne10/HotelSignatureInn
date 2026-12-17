import mongoose from 'mongoose';
import { env } from '../../config/env';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAllConnected } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { compressDataUrlImage } from '../../utils/dbCompression';
import {
  IKnowledgeItemDocument,
  KnowledgeItemModel,
} from '../knowledge-base/knowledgebase.model';
import { HotelTimingModel, MenuImageModel } from './hotels.model';
import { SingleHotelProfileView } from './hotels.types';
import {
  CreateHotelTimingInput,
  CreateMenuImageInput,
  UpdateHotelProfileInput,
  UpdateHotelTimingInput,
} from './hotels.validation';

const toSingleHotelProfileView = (doc: IKnowledgeItemDocument): SingleHotelProfileView => ({
  _id: String(doc._id),
  name: doc.hotelName || env.HOTEL_NAME,
  address: doc.address,
  phone: doc.phone,
  email: doc.email,
  wifiSsid: doc.wifiSsid,
  wifiPassword: doc.wifiPassword,
  aboutDescription: doc.aboutDescription,
  checkInTime: doc.checkInTime || '14:00',
  checkOutTime: doc.checkOutTime || '11:00',
  defaultCurrency: doc.defaultCurrency || 'USD',
  totalFloors: doc.totalFloors,
  totalRooms: doc.totalRooms,
});

export const getSingleHotelConfigDoc = async (): Promise<IKnowledgeItemDocument> => {
  let doc = await KnowledgeItemModel.findOne({ category: 'hotel_profile' });
  if (!doc) {
    doc = await KnowledgeItemModel.create({
      category: 'hotel_profile',
      title: 'Hotel Profile',
      content: env.HOTEL_NAME,
      hotelName: env.HOTEL_NAME,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      defaultCurrency: 'USD',
      isAvailable: true,
      isActive: true,
    });
  }
  return doc;
};

export const getHotelProfile = async (): Promise<SingleHotelProfileView> => {
  const doc = await getSingleHotelConfigDoc();
  return toSingleHotelProfileView(doc);
};

/**
 * Safely resolves the single hotel's Reception phone number / front-desk extension
 * for guardrail messages (even in offline/unmocked test environments).
 */
export const getReceptionContactNumber = async (): Promise<string> => {
  const canQuery =
    mongoose.connection.readyState === 1 ||
    'mock' in (KnowledgeItemModel.findOne as unknown as Record<string, unknown>);

  if (canQuery) {
    try {
      const doc = await KnowledgeItemModel.findOne({ category: 'hotel_profile' });
      if (doc?.phone && doc.phone.trim().length > 0) {
        return `${doc.phone.trim()} (Front Desk Ext. 100)`;
      }
    } catch {
      // Fall back to standard Front Desk extension
    }
  }

  return 'Front Desk Ext. 100';
};

export const updateHotelProfile = async (
  input: UpdateHotelProfileInput
): Promise<SingleHotelProfileView> => {
  const doc = await getSingleHotelConfigDoc();
  if (input.name !== undefined) {
    doc.hotelName = input.name;
    doc.content = input.name;
  }
  if (input.address !== undefined) doc.address = input.address;
  if (input.phone !== undefined) doc.phone = input.phone;
  if (input.email !== undefined) doc.email = input.email;
  if (input.wifiSsid !== undefined) doc.wifiSsid = input.wifiSsid;
  if (input.wifiPassword !== undefined) doc.wifiPassword = input.wifiPassword;
  if (input.aboutDescription !== undefined) doc.aboutDescription = input.aboutDescription;
  if (input.checkInTime !== undefined) doc.checkInTime = input.checkInTime;
  if (input.checkOutTime !== undefined) doc.checkOutTime = input.checkOutTime;
  if (input.defaultCurrency !== undefined) doc.defaultCurrency = input.defaultCurrency;

  await doc.save();

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'about',
    updatedAt: new Date().toISOString(),
  });

  return toSingleHotelProfileView(doc);
};

// ---------------- Menu Images (Compressed WebP Binary Storage) ----------------

export const listMenuImages = async () => {
  return MenuImageModel.find({ isActive: true }).sort({
    sortOrder: 1,
    createdAt: 1,
  });
};

export const createMenuImage = async (
  input: CreateMenuImageInput,
  staffId?: string
) => {
  const [existingCount, compressed] = await Promise.all([
    MenuImageModel.countDocuments({ isActive: true }),
    compressDataUrlImage(input.imageDataUrl),
  ]);

  const created = await MenuImageModel.create({
    title:
      input.title && input.title.trim()
        ? input.title.trim()
        : `Menu Page ${existingCount + 1}`,
    imageData: compressed.imageData,
    mimeType: compressed.mimeType,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
    sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : existingCount,
    isActive: true,
    uploadedBy: staffId && mongoose.isValidObjectId(staffId) ? staffId : undefined,
  });

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'menu',
    updatedAt: new Date().toISOString(),
  });

  return created;
};

export const deleteMenuImage = async (imageId: string) => {
  const deleted = await MenuImageModel.findByIdAndDelete(imageId);
  if (!deleted) {
    throw new AppError('Menu image not found.', 404, 'MENU_IMAGE_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'menu',
    updatedAt: new Date().toISOString(),
  });

  return { id: imageId, deleted: true };
};

// ---------------- Structured Hotel Timings ----------------

export const listHotelTimings = async () => {
  return HotelTimingModel.find({ isActive: true }).sort({
    sortOrder: 1,
    createdAt: 1,
  });
};

export const createHotelTiming = async (
  input: CreateHotelTimingInput,
  staffId?: string
) => {
  const existingCount = await HotelTimingModel.countDocuments({ isActive: true });
  const created = await HotelTimingModel.create({
    activity: input.activity.trim(),
    fromTime: input.fromTime.trim(),
    toTime: input.toTime.trim(),
    details: input.details?.trim() || '',
    sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : existingCount,
    isActive: true,
    updatedBy: staffId && mongoose.isValidObjectId(staffId) ? staffId : undefined,
  });

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'timings',
    updatedAt: new Date().toISOString(),
  });

  return created;
};

export const updateHotelTiming = async (
  timingId: string,
  input: UpdateHotelTimingInput,
  staffId?: string
) => {
  const payload: Record<string, unknown> = { ...input };
  if (staffId && mongoose.isValidObjectId(staffId)) {
    payload.updatedBy = staffId;
  }

  const updated = await HotelTimingModel.findByIdAndUpdate(timingId, payload, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    throw new AppError('Hotel timing not found.', 404, 'TIMING_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'timings',
    updatedAt: new Date().toISOString(),
  });

  return updated;
};

export const deleteHotelTiming = async (timingId: string) => {
  const deleted = await HotelTimingModel.findByIdAndDelete(timingId);
  if (!deleted) {
    throw new AppError('Hotel timing not found.', 404, 'TIMING_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'timings',
    updatedAt: new Date().toISOString(),
  });

  return { id: timingId, deleted: true };
};
