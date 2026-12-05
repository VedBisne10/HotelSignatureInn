import { AuthJwtPayload, GuestJwtPayload, StaffJwtPayload } from './auth.types';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthJwtPayload;
      staff?: StaffJwtPayload;
      guest?: GuestJwtPayload;
    }
  }
}

export {};
