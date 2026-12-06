import { Request, Response } from 'express';
import { asyncHandler, sendSuccess } from '../../utils/apiResponse';
import { getHotelProfile, updateHotelProfile } from './hotels.service';

export const getHotelProfileController = asyncHandler(async (_req: Request, res: Response) => {
  const hotel = await getHotelProfile();
  return sendSuccess(res, hotel, 'Hotel profile retrieved');
});

export const updateHotelProfileController = asyncHandler(async (req: Request, res: Response) => {
  const hotel = await updateHotelProfile(req.body);
  return sendSuccess(res, hotel, 'Hotel profile updated');
});
