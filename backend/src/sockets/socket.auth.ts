import { Socket } from 'socket.io';
import { AuthJwtPayload } from '../types/auth.types';
import { verifyAuthToken } from '../utils/generateToken';

export interface SocketData {
  auth: AuthJwtPayload;
}

export const socketAuthMiddleware = (
  socket: Socket,
  next: (err?: Error) => void
): void => {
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
      return next(new Error('UNAUTHORIZED: Authentication token required for real-time connection'));
    }

    const decoded = verifyAuthToken(rawToken);
    socket.data.auth = decoded;
    return next();
  } catch {
    return next(new Error('UNAUTHORIZED: Invalid or expired token'));
  }
};
