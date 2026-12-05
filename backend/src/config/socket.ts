import { ServerOptions } from 'socket.io';
import { corsOptions } from './cors';

export const socketServerOptions: Partial<ServerOptions> = {
  cors: corsOptions,
  pingTimeout: 20000,
  pingInterval: 25000,
  maxHttpBufferSize: 64 * 1024, // 64 KB cap against oversized socket payloads
};
