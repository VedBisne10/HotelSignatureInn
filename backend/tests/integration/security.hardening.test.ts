import mongoose from 'mongoose';
import { Socket } from 'socket.io';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { ROLES } from '../../src/constants';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { socketAuthMiddleware } from '../../src/sockets/socket.auth';
import { signGuestToken, signStaffToken } from '../../src/utils/generateToken';

describe('Phase 6 Security Hardening & Socket.IO Handshake Auth', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips NoSQL $gt/$ne operator injection payloads before validation', async () => {
    const res = await request(app)
      .post('/api/auth/staff/login')
      .send({
        email: { $gt: '' },
        password: { $ne: 'wrong' },
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects oversized JSON payloads above 32 KB with 413 PAYLOAD_TOO_LARGE', async () => {
    const hugeText = 'A'.repeat(40 * 1024);
    const res = await request(app)
      .post('/api/auth/staff/login')
      .send({ email: 'admin@signatureinn.com', password: hugeText });

    expect(res.status).toBe(413);
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('applies Helmet security headers and optional HTTPS redirect while allowing /api/health', async () => {
    const httpsApp = createApp({ enforceHttps: true });

    const healthRes = await request(httpsApp)
      .get('/api/health')
      .set('X-Forwarded-Proto', 'http');
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['x-frame-options']).toBe('DENY');

    const insecureRes = await request(httpsApp)
      .get('/api/unknown')
      .set('Host', 'concierge.signatureinn.com')
      .set('X-Forwarded-Proto', 'http');
    expect(insecureRes.status).toBe(301);
    expect(insecureRes.headers.location).toBe('https://concierge.signatureinn.com/api/unknown');
  });

  it('enforces JWT authentication and checkout revocation on Socket.IO handshakes', async () => {
    const runHandshake = (token?: string) =>
      new Promise<{ err?: Error; socket: Socket }>((resolve) => {
        const fakeSocket = {
          handshake: {
            auth: token ? { token } : {},
            headers: {},
          },
          data: {},
        } as unknown as Socket;

        void socketAuthMiddleware(fakeSocket, (err) => {
          resolve({ err, socket: fakeSocket });
        });
      });

    // 1. Missing token rejected
    const missing = await runHandshake(undefined);
    expect(missing.err).toBeDefined();

    // 2. Valid staff token accepted
    const staffToken = signStaffToken({
      sub: 'staff-100',
      email: 'admin@signatureinn.com',
      name: 'Admin',
      role: ROLES.ADMIN,
    });
    const okStaff = await runHandshake(staffToken);
    expect(okStaff.err).toBeUndefined();
    expect(okStaff.socket.data.auth.tokenType).toBe('staff');

    // 3. Checked-out guest token rejected immediately
    const guestToken = signGuestToken({
      sub: new mongoose.Types.ObjectId().toString(),
      stayId: new mongoose.Types.ObjectId().toString(),
      qrToken: 'revoked-qr-token-101',
      roomNumber: '101',
      firstName: 'John',
      lastName: 'Winston',
    });

    vi.spyOn(QRCodeModel, 'exists').mockResolvedValueOnce(null);
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValueOnce(null);

    const revokedGuest = await runHandshake(guestToken);
    expect(revokedGuest.err).toBeDefined();
    expect(revokedGuest.err?.message).toContain('GUEST_SESSION_REVOKED');
  });
});
