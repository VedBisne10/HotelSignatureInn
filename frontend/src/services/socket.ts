import { io, Socket } from 'socket.io-client';

const resolveSocketUrl = (): string | undefined => {
  const configured = (import.meta.env.VITE_SOCKET_URL as string | undefined)?.trim();
  if (!configured) {
    // Same-origin connection (proxied by Vite in dev across both laptop & Wi-Fi phones)
    return undefined;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    (configured.includes('localhost') || configured.includes('127.0.0.1'))
  ) {
    return undefined;
  }
  return configured;
};

export const createRealtimeSocket = (token: string): Socket => {
  const targetUrl = resolveSocketUrl();
  const options = {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  };

  return targetUrl ? io(targetUrl, options) : io(options);
};
