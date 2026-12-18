import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { createRealtimeSocket } from '../services/socket';

export const SOCKET_EVENTS = {
  CONNECTED_ACK: 'connection:ack',
  CHAT_NEW_MESSAGE: 'chat:new_message',
  CHAT_AI_TYPING: 'chat:ai_typing',
  CHAT_MESSAGE_DELETED: 'chat:message_deleted',
  CHAT_CLEARED: 'chat:cleared',
  REQUEST_CREATED: 'request:created',
  REQUEST_STATUS_UPDATED: 'request:status_updated',
  REQUEST_REASSIGNED: 'request:reassigned',
  REQUEST_COMPLETED: 'request:completed',
  REQUEST_DELETED: 'request:deleted',
  REQUESTS_CLEARED: 'request:cleared',
  STAY_CHECKED_OUT: 'stay:checked_out',
  HOTEL_CONTENT_UPDATED: 'hotel:content_updated',
} as const;

export const useRealtimeSocket = (token: string | null) => {
  const [isConnected, setIsConnected] = useState(false);
  const [hasConnectedOnce, setHasConnectedOnce] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);

  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketInstance(null);
      setIsConnected(false);
      setHasConnectedOnce(false);
      return;
    }

    const socket = createRealtimeSocket(token);
    socketRef.current = socket;
    setSocketInstance(socket);

    const onConnect = () => {
      setIsConnected(true);
      setHasConnectedOnce(true);
    };
    const onDisconnect = () => setIsConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  return {
    socket: socketInstance,
    isConnected,
    isReconnecting: Boolean(token && hasConnectedOnce && !isConnected),
  };
};
