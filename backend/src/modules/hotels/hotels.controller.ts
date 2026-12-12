import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import {
  createHotelTiming,
  createMenuImage,
  deleteHotelTiming,
  deleteMenuImage,
  getHotelProfile,
  listHotelTimings,
  listMenuImages,
  updateHotelProfile,
  updateHotelTiming,
} from './hotels.service';

export const getHotelProfileController = asyncHandler(async (_req: Request, res: Response) => {
  const hotel = await getHotelProfile();
  return sendSuccess(res, hotel, 'Hotel profile retrieved');
});

export const updateHotelProfileController = asyncHandler(async (req: Request, res: Response) => {
  const hotel = await updateHotelProfile(req.body);
  return sendSuccess(res, hotel, 'Hotel profile updated');
});

export const listMenuImagesController = asyncHandler(async (_req: Request, res: Response) => {
  const images = await listMenuImages();
  return sendSuccess(res, images, 'Menu images retrieved');
});

export const createMenuImageController = asyncHandler(async (req: Request, res: Response) => {
  const created = await createMenuImage(req.body, req.staff?.sub);
  return sendSuccess(res, created, 'Menu image uploaded', 201);
});

export const deleteMenuImageController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteMenuImage(req.params.imageId);
  return sendSuccess(res, result, 'Menu image deleted');
});

export const listHotelTimingsController = asyncHandler(async (_req: Request, res: Response) => {
  const timings = await listHotelTimings();
  return sendSuccess(res, timings, 'Hotel timings retrieved');
});

export const createHotelTimingController = asyncHandler(async (req: Request, res: Response) => {
  const created = await createHotelTiming(req.body, req.staff?.sub);
  return sendSuccess(res, created, 'Hotel timing created', 201);
});

export const updateHotelTimingController = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateHotelTiming(req.params.timingId, req.body, req.staff?.sub);
  return sendSuccess(res, updated, 'Hotel timing updated');
});

export const deleteHotelTimingController = asyncHandler(async (req: Request, res: Response) => {
  const result = await deleteHotelTiming(req.params.timingId);
  return sendSuccess(res, result, 'Hotel timing deleted');
});
