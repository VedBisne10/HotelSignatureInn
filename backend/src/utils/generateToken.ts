import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthJwtPayload, GuestJwtPayload, StaffJwtPayload } from '../types/auth.types';

export const signStaffToken = (payload: Omit<StaffJwtPayload, 'tokenType'>): string => {
  const fullPayload: StaffJwtPayload = {
    ...payload,
    tokenType: 'staff',
  };
  const options: SignOptions = {
    expiresIn: env.JWT_STAFF_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(fullPayload, env.JWT_SECRET, options);
};

export const signGuestToken = (payload: Omit<GuestJwtPayload, 'tokenType'>): string => {
  const fullPayload: GuestJwtPayload = {
    ...payload,
    tokenType: 'guest',
  };
  const options: SignOptions = {
    expiresIn: env.JWT_GUEST_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(fullPayload, env.JWT_SECRET, options);
};

export const verifyAuthToken = (token: string): AuthJwtPayload => {
  return jwt.verify(token, env.JWT_SECRET) as AuthJwtPayload;
};

export const generateSecureQrToken = (byteLength = 24): string => {
  return crypto.randomBytes(byteLength).toString('hex');
};
