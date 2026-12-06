import { env } from '../../config/env';
import { HotelModel } from './hotels.model';
import { UpdateHotelProfileInput } from './hotels.validation';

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

export const updateHotelProfile = async (input: UpdateHotelProfileInput) => {
  const hotel = await getHotelProfile();
  Object.assign(hotel, input);
  await hotel.save();
  return hotel;
};
