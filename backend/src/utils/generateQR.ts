import QRCode from 'qrcode';
import { env } from '../config/env';
import { resolveMobileAccessibleBaseUrl } from './networkIp';

export interface GeneratedGuestQR {
  qrToken: string;
  guestChatUrl: string;
  qrDataUrl: string;
}

export const buildGuestChatUrl = (qrToken: string, customBaseUrl?: string): string => {
  const baseUrl = customBaseUrl
    ? customBaseUrl.trim().replace(/\/+$/, '')
    : resolveMobileAccessibleBaseUrl(env.FRONTEND_URL);
  return `${baseUrl}/chat/${encodeURIComponent(qrToken)}`;
};

export const generateGuestQRCode = async (
  qrToken: string,
  customBaseUrl?: string
): Promise<GeneratedGuestQR> => {
  const guestChatUrl = buildGuestChatUrl(qrToken, customBaseUrl);
  const qrDataUrl = await QRCode.toDataURL(guestChatUrl, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 340,
    color: {
      dark: '#111111',
      light: '#ffffff',
    },
  });

  return {
    qrToken,
    guestChatUrl,
    qrDataUrl,
  };
};
