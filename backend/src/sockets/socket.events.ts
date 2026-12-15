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

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];
