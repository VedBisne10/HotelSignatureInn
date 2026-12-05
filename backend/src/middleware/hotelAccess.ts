import { RequestHandler } from 'express';
import { AppError } from '../utils/apiResponse';

/**
 * Enforces hotel tenant isolation whenever a hotelId is bound to the authenticated
 * JWT and passed via route params or body.
 */
export const enforceHotelAccess: RequestHandler = (req, _res, next) => {
  const tokenHotelId = req.auth?.hotelId;
  const requestedHotelId =
    (typeof req.params?.hotelId === 'string' ? req.params.hotelId : undefined) ||
    (typeof req.body?.hotelId === 'string' ? req.body.hotelId : undefined);

  if (tokenHotelId && requestedHotelId && tokenHotelId !== requestedHotelId) {
    return next(
      new AppError('Cross-property access is not permitted.', 403, 'HOTEL_ACCESS_DENIED')
    );
  }

  return next();
};
