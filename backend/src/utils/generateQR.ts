import QRCode from 'qrcode';
import { env } from '../config/env';

export interface GeneratedGuestQR {
  qrToken: string;
  guestChatUrl: string;
  qrDataUrl: string;
}

export const buildGuestChatUrl = (qrToken: string): string => {
  const baseUrl = env.FRONTEND_URL.split(',')[0].trim().replace(/\/+$/, '');
  return `${baseUrl}/chat/${encodeURIComponent(qrToken)}`;
};

export const generateGuestQRCode = async (qrToken: string): Promise<GeneratedGuestQR> => {
  const guestChatUrl = buildGuestChatUrl(qrToken);
  const qrDataUrl = await QRCode.toDataURL(guestChatUrl, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 320,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  return {
    qrToken,
    guestChatUrl,
    qrDataUrl,
  };
};
