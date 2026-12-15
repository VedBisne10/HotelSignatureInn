import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { socketServerOptions } from '../config/socket';
import { DepartmentCode, ROLES } from '../constants';
import { AuthJwtPayload } from '../types/auth.types';
import { logger } from '../utils/logger';
import { socketAuthMiddleware } from './socket.auth';
import { SOCKET_EVENTS } from './socket.events';
import { SOCKET_ROOMS } from './socket.rooms';

let ioInstance: SocketIOServer | null = null;

export const initSocketServer = (httpServer: HttpServer): SocketIOServer => {
  const io = new SocketIOServer(httpServer, socketServerOptions);

  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    const auth = socket.data.auth as AuthJwtPayload | undefined;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    // Per-socket packet rate limiter (max 30 incoming client events per 10-second window)
    let windowStartMs = Date.now();
    let packetCount = 0;
    socket.use((_packet, next) => {
      const now = Date.now();
      if (now - windowStartMs > 10_000) {
        windowStartMs = now;
        packetCount = 0;
      }
      packetCount += 1;
      if (packetCount > 30) {
        logger.warn('Disconnecting socket due to event flood rate limit', {
          socketId: socket.id,
          tokenType: auth.tokenType,
        });
        next(new Error('RATE_LIMIT_EXCEEDED: Too many real-time events'));
        socket.disconnect(true);
        return;
      }
      next();
    });

    const joinedRooms: string[] = [];

    if (auth.tokenType === 'guest') {
      const stayRoom = SOCKET_ROOMS.stay(auth.stayId);
      const guestRoom = SOCKET_ROOMS.guest(auth.sub);
      socket.join([stayRoom, guestRoom]);
      joinedRooms.push(stayRoom, guestRoom);
    } else if (auth.tokenType === 'staff') {
      if (auth.role === ROLES.ADMIN || auth.role === ROLES.RECEPTION) {
        socket.join(SOCKET_ROOMS.ADMIN_ALL);
        joinedRooms.push(SOCKET_ROOMS.ADMIN_ALL);
        if (auth.role === ROLES.RECEPTION) {
          const receptionRoom = SOCKET_ROOMS.department('reception');
          socket.join(receptionRoom);
          joinedRooms.push(receptionRoom);
        }
      } else if (auth.department) {
        const deptRoom = SOCKET_ROOMS.department(auth.department);
        socket.join(deptRoom);
        joinedRooms.push(deptRoom);
      }
    }

    socket.emit(SOCKET_EVENTS.CONNECTED_ACK, {
      socketId: socket.id,
      rooms: joinedRooms,
      connectedAt: new Date().toISOString(),
    });

    logger.debug('Socket client connected', {
      socketId: socket.id,
      tokenType: auth.tokenType,
      rooms: joinedRooms,
    });

    socket.on('disconnect', (reason) => {
      logger.debug('Socket client disconnected', { socketId: socket.id, reason });
    });
  });

  ioInstance = io;
  return io;
};

export const getSocketServer = (): SocketIOServer | null => ioInstance;

export const emitToStay = (stayId: string, event: string, payload: unknown): void => {
  ioInstance?.to(SOCKET_ROOMS.stay(stayId)).emit(event, payload);
};

export const emitToDepartment = (
  department: DepartmentCode,
  event: string,
  payload: unknown
): void => {
  ioInstance?.to(SOCKET_ROOMS.department(department)).emit(event, payload);
};

export const emitToAdmins = (event: string, payload: unknown): void => {
  ioInstance?.to(SOCKET_ROOMS.ADMIN_ALL).emit(event, payload);
};

export const emitToDepartmentAndAdmins = (
  department: DepartmentCode,
  event: string,
  payload: unknown
): void => {
  ioInstance
    ?.to(SOCKET_ROOMS.department(department))
    .to(SOCKET_ROOMS.ADMIN_ALL)
    .emit(event, payload);
};

export const emitToAllConnected = (event: string, payload: unknown): void => {
  ioInstance?.emit(event, payload);
};
