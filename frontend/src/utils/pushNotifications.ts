import { staffApi } from '../services/api';
import { ApiSuccessResponse } from '../types';

export interface StaffNotificationConfigResponse {
  vapidPublicKey: string;
  myPushDeviceCount: number;
  myTelegramChatId: string;
  telegramBotConfigured: boolean;
  telegramBotTokenMasked?: string | null;
  departmentTargets?: Array<{
    code: string;
    name: string;
    telegramChatId: string;
  }>;
}

export const isBrowserPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const getCurrentPushSubscription = async (): Promise<PushSubscription | null> => {
  if (!isBrowserPushSupported()) return null;
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
};

export const subscribeDeviceToStaffPush = async (vapidPublicKey: string): Promise<void> => {
  if (!isBrowserPushSupported()) {
    throw new Error(
      'Phone lock-screen push notifications require HTTPS (or localhost). Use Telegram Alerts below while testing over local Wi-Fi HTTP.'
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was declined in your browser settings.');
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  const serialized = subscription.toJSON();
  if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys?.auth) {
    throw new Error('Could not read browser push subscription keys.');
  }

  await staffApi.post<ApiSuccessResponse<unknown>>('/notifications/push/subscribe', {
    endpoint: serialized.endpoint,
    keys: {
      p256dh: serialized.keys.p256dh,
      auth: serialized.keys.auth,
    },
    userAgent: navigator.userAgent.slice(0, 280),
  });
};

export const unsubscribeDeviceFromStaffPush = async (): Promise<void> => {
  if (!isBrowserPushSupported()) return;
  const sub = await getCurrentPushSubscription();
  const endpoint = sub?.endpoint;
  if (sub) {
    await sub.unsubscribe();
  }
  await staffApi.delete('/notifications/push/unsubscribe', {
    data: endpoint ? { endpoint } : {},
  });
};
