import { AppError } from '../../utils/apiResponse';
import { generateGuestQRCode } from '../../utils/generateQR';
import { generateSecureQrToken } from '../../utils/generateToken';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { QRCodeModel } from './qrcodes.model';

export const getQrCodesForStay = async (stayId: string) => {
  const qrCodes = await QRCodeModel.find({ stayId }).sort({ createdAt: 1 });
  // Ensure every active QR record has its printable PNG data URL populated
  for (const qr of qrCodes) {
    if (!qr.qrDataUrl && qr.status === 'active') {
      const generated = await generateGuestQRCode(qr.qrToken);
      qr.qrDataUrl = generated.qrDataUrl;
      qr.guestChatUrl = generated.guestChatUrl;
      await qr.save();
    }
  }
  return qrCodes;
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
