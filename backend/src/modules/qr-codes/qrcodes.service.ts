import { AppError } from '../../utils/apiResponse';
import { buildGuestChatUrl, generateGuestQRCode } from '../../utils/generateQR';
import { generateSecureQrToken } from '../../utils/generateToken';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { IQRCodeDocument, QRCodeModel } from './qrcodes.model';

export const syncQrDocsToCurrentNetworkUrl = async (
  qrCodes: IQRCodeDocument[]
): Promise<IQRCodeDocument[]> => {
  for (const qr of qrCodes) {
    if (qr.status !== 'active') continue;
    const expectedUrl = buildGuestChatUrl(qr.qrToken);
    if (!qr.qrDataUrl || qr.guestChatUrl !== expectedUrl) {
      const generated = await generateGuestQRCode(qr.qrToken);
      qr.guestChatUrl = generated.guestChatUrl;
      qr.qrDataUrl = generated.qrDataUrl;
      await qr.save();
    }
  }
  return qrCodes;
};

export const getQrCodesForStay = async (stayId: string) => {
  const qrCodes = await QRCodeModel.find({ stayId }).sort({ createdAt: 1 });
  return syncQrDocsToCurrentNetworkUrl(qrCodes);
};

export const regenerateGuestQrCode = async (qrId: string) => {
  const existingQr = await QRCodeModel.findById(qrId);
  if (!existingQr) {
    throw new AppError('QR code record not found.', 404, 'QR_NOT_FOUND');
  }

  const stay = await GuestSessionModel.findById(existingQr.stayId);
  if (!stay || stay.status !== 'active') {
    throw new AppError('Cannot regenerate a QR code for a checked-out stay.', 400, 'STAY_NOT_ACTIVE');
  }

  const now = new Date();
  existingQr.status = 'revoked';
  existingQr.revokedAt = now;
  await existingQr.save();

  const newQrToken = generateSecureQrToken();
  const generated = await generateGuestQRCode(newQrToken);

  const member = stay.guests.find(
    (g) => String(g._id) === String(existingQr.guestMemberId)
  );
  if (member) {
    member.qrToken = newQrToken;
    member.isActive = true;
    await stay.save();
  }

  const replacementQr = await QRCodeModel.create({
    qrToken: newQrToken,
    stayId: stay._id,
    guestMemberId: existingQr.guestMemberId,
    roomNumber: stay.roomNumber,
    guestFirstName: existingQr.guestFirstName,
    guestLastName: existingQr.guestLastName,
    guestChatUrl: generated.guestChatUrl,
    qrDataUrl: generated.qrDataUrl,
    status: 'active',
    expiresAt: stay.expectedCheckOutAt,
  });

  return replacementQr;
};

export const revokeSingleGuestQrCode = async (qrId: string) => {
  const qr = await QRCodeModel.findById(qrId);
  if (!qr) {
    throw new AppError('QR code record not found.', 404, 'QR_NOT_FOUND');
  }

  qr.status = 'revoked';
  qr.revokedAt = new Date();
  await qr.save();

  const stay = await GuestSessionModel.findById(qr.stayId);
  if (stay) {
    const member = stay.guests.find(
      (g) => String(g._id) === String(qr.guestMemberId)
    );
    if (member) {
      member.isActive = false;
      await stay.save();
    }
  }

  return qr;
};
