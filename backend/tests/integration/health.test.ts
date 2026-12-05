import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { generateGuestQRCode } from '../../src/utils/generateQR';
import {
  generateSecureQrToken,
  signGuestToken,
  signStaffToken,
  verifyAuthToken,
} from '../../src/utils/generateToken';

describe('Phase 1 Backend Foundation', () => {
  const app = createApp();

  it('GET /api/health returns service diagnostics', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('hotel-signature-inn-api');
    expect(res.body.data.hotelName).toBeDefined();
    expect(['connected', 'connecting', 'disconnected', 'unconfigured']).toContain(
      res.body.data.database
    );
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
  });

  it('signs and verifies staff and guest JWT payloads and generates QR codes', async () => {
    const qrToken = generateSecureQrToken();
    expect(qrToken).toHaveLength(48);

    const qr = await generateGuestQRCode(qrToken);
    expect(qr.guestChatUrl).toContain(`/chat/${qrToken}`);
    expect(qr.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

    const staffJwt = signStaffToken({
      sub: 'staff-1',
      email: 'admin@signatureinn.com',
      name: 'Admin',
      role: 'admin',
    });
    const decodedStaff = verifyAuthToken(staffJwt);
    expect(decodedStaff.tokenType).toBe('staff');

    const guestJwt = signGuestToken({
      sub: 'guest-1',
      stayId: 'stay-101',
      qrToken,
      roomNumber: '101',
      firstName: 'John',
      lastName: 'Winston',
    });
    const decodedGuest = verifyAuthToken(guestJwt);
    expect(decodedGuest.tokenType).toBe('guest');
    if (decodedGuest.tokenType === 'guest') {
      expect(decodedGuest.roomNumber).toBe('101');
      expect(decodedGuest.lastName).toBe('Winston');
    }
  });
});
