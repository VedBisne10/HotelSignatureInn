import { Socket } from 'socket.io';
import {
  validateActiveGuestSession,
  validateActiveStaffSession,
} from '../modules/auth/auth.service';
import { AuthJwtPayload } from '../types/auth.types';
import { verifyAuthToken } from '../utils/generateToken';

export interface SocketData {
  auth: AuthJwtPayload;
}

export const socketAuthMiddleware = async (
  socket: Socket,
  next: (err?: Error) => void
): Promise<void> => {
  try {
    const handshakeAuthToken =
      typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;
    const headerAuth = socket.handshake.headers.authorization;
    const bearerToken =
      headerAuth && headerAuth.startsWith('Bearer ')
        ? headerAuth.slice('Bearer '.length).trim()
        : undefined;

    const rawToken = handshakeAuthToken || bearerToken;
    if (!rawToken) {
      return next(
        new Error('UNAUTHORIZED: Authentication token required for real-time connection')
      );
    }

    const decoded = verifyAuthToken(rawToken);

    if (decoded.tokenType === 'guest') {
      const isActive = await validateActiveGuestSession(decoded);
      if (!isActive) {
        return next(new Error('GUEST_SESSION_REVOKED: Stay has been checked out or QR revoked'));
      }
      socket.data.auth = decoded;
    } else {
      const activeStaff = await validateActiveStaffSession(decoded);
      if (!activeStaff) {
        return next(new Error('STAFF_ACCOUNT_INACTIVE: Staff account is deactivated'));
      }
      socket.data.auth = activeStaff;
    }

    return next();
  } catch {
    return next(new Error('UNAUTHORIZED: Invalid or expired token'));
  }
};
