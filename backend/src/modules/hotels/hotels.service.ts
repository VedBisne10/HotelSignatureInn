import mongoose from 'mongoose';
import { env } from '../../config/env';
import { SOCKET_EVENTS } from '../../sockets/socket.events';
import { emitToAllConnected } from '../../sockets/socket.server';
import { AppError } from '../../utils/apiResponse';
import { HotelModel, HotelTimingModel, MenuImageModel } from './hotels.model';
import {
  CreateHotelTimingInput,
  CreateMenuImageInput,
  UpdateHotelProfileInput,
  UpdateHotelTimingInput,
} from './hotels.validation';

export const getHotelProfile = async () => {
  let hotel = await HotelModel.findOne({ isActive: true });
  if (!hotel) {
    hotel = await HotelModel.create({
      name: env.HOTEL_NAME,
      code: 'SIGNATURE_INN',
      checkInTime: '14:00',
      checkOutTime: '11:00',
      defaultCurrency: 'USD',
      isActive: true,
    });
  }
  return hotel;
};

/**
 * Safely resolves the hotel's Reception phone number / front-desk extension for
 * guardrail messages (even in offline/unmocked test environments).
 */
export const getReceptionContactNumber = async (): Promise<string> => {
  const canQueryHotel =
    mongoose.connection.readyState === 1 ||
    'mock' in (HotelModel.findOne as unknown as Record<string, unknown>);

  if (canQueryHotel) {
    try {
      const hotel = await HotelModel.findOne({ isActive: true });
      if (hotel?.phone && hotel.phone.trim().length > 0) {
        return `${hotel.phone.trim()} (Front Desk Ext. 100)`;
      }
    } catch {
      // Fall back to standard Front Desk extension
    }
  }

  return 'Front Desk Ext. 100';
};

export const updateHotelProfile = async (input: UpdateHotelProfileInput) => {
  const hotel = await getHotelProfile();
  Object.assign(hotel, input);
  await hotel.save();

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'about',
    updatedAt: new Date().toISOString(),
  });

  return hotel;
};

// ---------------- Menu Images ----------------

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
  const existingCount = await MenuImageModel.countDocuments({ isActive: true });
  const created = await MenuImageModel.create({
    title: input.title && input.title.trim() ? input.title.trim() : `Menu Page ${existingCount + 1}`,
    imageDataUrl: input.imageDataUrl,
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
    activity: input.activity,
    fromTime: input.fromTime,
    toTime: input.toTime,
    details: input.details ?? '',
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
    throw new AppError('Hotel timing entry not found.', 404, 'HOTEL_TIMING_NOT_FOUND');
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
    throw new AppError('Hotel timing entry not found.', 404, 'HOTEL_TIMING_NOT_FOUND');
  }

  emitToAllConnected(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, {
    section: 'timings',
    updatedAt: new Date().toISOString(),
  });

  return { id: timingId, deleted: true };
};
