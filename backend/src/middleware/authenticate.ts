import { RequestHandler } from 'express';
import { GuestJwtPayload, StaffJwtPayload } from '../types/auth.types';
import { AppError, asyncHandler } from '../utils/apiResponse';
import { verifyAuthToken } from '../utils/generateToken';
import { setCurrentRlsActorFromJwt } from './rlsContext';

export type GuestSessionValidator = (payload: GuestJwtPayload) => Promise<boolean>;
export type StaffSessionValidator = (
  payload: StaffJwtPayload
) => Promise<StaffJwtPayload | null>;

let activeGuestSessionValidator: GuestSessionValidator | null = null;
let activeStaffSessionValidator: StaffSessionValidator | null = null;

/**
 * Registers a DB-backed check so checked-out stays or revoked QR codes immediately
 * invalidate existing Guest JWTs.
 */
export const registerGuestSessionValidator = (validator: GuestSessionValidator): void => {
  activeGuestSessionValidator = validator;
};

/**
 * Registers a DB-backed check so deactivated staff accounts immediately lose access
 * and live role/department updates take effect without waiting for JWT expiry.
 */
export const registerStaffSessionValidator = (validator: StaffSessionValidator): void => {
  activeStaffSessionValidator = validator;
};

const extractBearerToken = (authorizationHeader?: string): string => {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Missing Bearer token.', 401, 'UNAUTHORIZED');
  }
  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError('Authentication required. Empty Bearer token.', 401, 'UNAUTHORIZED');
  }
  return token;
};

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  const payload = verifyAuthToken(token);

  if (payload.tokenType === 'staff') {
    let activeStaff = payload;
    if (activeStaffSessionValidator) {
      const validated = await activeStaffSessionValidator(payload);
      if (!validated) {
        throw new AppError(
          'Your staff account has been deactivated. Please contact an Administrator.',
          401,
          'STAFF_ACCOUNT_INACTIVE'
        );
      }
      activeStaff = validated;
    }
    req.auth = activeStaff;
    req.staff = activeStaff;
    setCurrentRlsActorFromJwt(activeStaff);
  } else if (payload.tokenType === 'guest') {
    if (activeGuestSessionValidator) {
      const isActive = await activeGuestSessionValidator(payload);
      if (!isActive) {
        throw new AppError(
          'Your hotel stay session is no longer active. Please contact Reception if you need assistance.',
          401,
          'GUEST_SESSION_REVOKED'
        );
      }
    }
    req.auth = payload;
    req.guest = payload;
    setCurrentRlsActorFromJwt(payload);
  }

  next();
});

export const authenticateStaff: RequestHandler = (req, res, next) => {
  authenticate(req, res, (err) => {
    if (err) return next(err);
    if (!req.staff) {
      return next(
        new AppError('Staff credentials required for this resource.', 403, 'STAFF_ONLY')
      );
    }
    return next();
  });
};

export const authenticateGuest: RequestHandler = (req, res, next) => {
  authenticate(req, res, (err) => {
    if (err) return next(err);
    if (!req.guest) {
      return next(
        new AppError('Active guest session required for this resource.', 403, 'GUEST_ONLY')
      );
    }
    return next();
  });
};
