import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import { Socket } from 'socket.io';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { DEPARTMENTS, ROLES } from '../../src/constants';
import { setRateLimitingEnabledForTests } from '../../src/middleware/rateLimiter';
import { resolveRlsFilter, runWithRlsActor } from '../../src/middleware/rlsContext';
import { DepartmentModel } from '../../src/modules/departments/departments.model';
import { EmployeeModel } from '../../src/modules/employees/employees.model';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { socketAuthMiddleware } from '../../src/sockets/socket.auth';
import { signGuestToken, signStaffToken } from '../../src/utils/generateToken';

describe('Phase 6 Security Hardening, Rate Limiting, Row-Level Security & Secret Audit', () => {
  const app = createApp();

  afterEach(() => {
    setRateLimitingEnabledForTests(false);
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

  it('enforces JWT authentication, stayId-bound QR check, and checkout revocation on Socket.IO handshakes', async () => {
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

    const missing = await runHandshake(undefined);
    expect(missing.err).toBeDefined();

    const staffToken = signStaffToken({
      sub: new mongoose.Types.ObjectId().toString(),
      email: 'admin@signatureinn.com',
      name: 'Admin',
      role: ROLES.ADMIN,
    });
    const okStaff = await runHandshake(staffToken);
    expect(okStaff.err).toBeUndefined();
    expect(okStaff.socket.data.auth.tokenType).toBe('staff');

    const stayId = new mongoose.Types.ObjectId().toString();
    const guestToken = signGuestToken({
      sub: new mongoose.Types.ObjectId().toString(),
      stayId,
      qrToken: 'revoked-qr-token-101',
      roomNumber: '101',
      firstName: 'John',
      lastName: 'Winston',
    });

    const qrExistsSpy = vi.spyOn(QRCodeModel, 'exists').mockResolvedValueOnce(null);
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValueOnce(null);

    const revokedGuest = await runHandshake(guestToken);
    expect(revokedGuest.err).toBeDefined();
    expect(revokedGuest.err?.message).toContain('GUEST_SESSION_REVOKED');
    // Confirm QR lookup is strictly bound to `stayId` as well as `qrToken`
    expect(qrExistsSpy.mock.calls[0]?.[0]).toMatchObject({
      qrToken: 'revoked-qr-token-101',
      stayId,
    });
  });

  it('enforces multi-tier HTTP rate limiting on brute-force login and registration endpoints', async () => {
    setRateLimitingEnabledForTests(true);

    // Registration rate limiter caps at 5 attempts per hour per IP
    let lastRegStatus = 0;
    let lastRegCode = '';
    for (let i = 0; i < 6; i += 1) {
      const res = await request(app)
        .post('/api/auth/staff/register')
        .send({ email: 'invalid-payload' });
      lastRegStatus = res.status;
      lastRegCode = res.body.code;
      if (i === 0) {
        expect(res.headers['ratelimit-limit']).toBeDefined();
      }
    }
    expect(lastRegStatus).toBe(429);
    expect(lastRegCode).toBe('REGISTRATION_RATE_LIMIT_EXCEEDED');

    // Login brute-force rate limiter caps at 10 failed attempts per 15 min per IP+email
    let lastLoginStatus = 0;
    let lastLoginCode = '';
    for (let i = 0; i < 11; i += 1) {
      const res = await request(app)
        .post('/api/auth/staff/login')
        .send({ email: 'bruteforce@signatureinn.com', password: '123' });
      lastLoginStatus = res.status;
      lastLoginCode = res.body.code;
    }
    expect(lastLoginStatus).toBe(429);
    expect(lastLoginCode).toBe('AUTH_RATE_LIMIT_EXCEEDED');
  });

  it('enforces MongoDB Row-Level Security (RLS) so Guests, Department Staff, and Reception only see their own data', async () => {
    const stayA = new mongoose.Types.ObjectId();
    const guestA = new mongoose.Types.ObjectId();
    const hkStaffId = new mongoose.Types.ObjectId();
    const receptionStaffId = new mongoose.Types.ObjectId();

    // 1. Anonymous actors are blocked from protected collections at the RLS layer
    expect(() => resolveRlsFilter('ChatMessage', { actorType: 'anonymous' }, false)).toThrow(
      /unauthenticated/i
    );

    // 2. Guest A is strictly locked to `stayId: stayA`, blocked from mutations & Employee records
    runWithRlsActor(
      {
        actorType: 'guest',
        sub: guestA.toString(),
        stayId: stayA.toString(),
        qrToken: 'qr-room-101',
        roomNumber: '101',
      },
      () => {
        const chatFilter = resolveRlsFilter(
          'ChatMessage',
          {
            actorType: 'guest',
            sub: guestA.toString(),
            stayId: stayA.toString(),
            qrToken: 'qr-room-101',
            roomNumber: '101',
          },
          false
        );
        expect(String(chatFilter?.stayId)).toBe(stayA.toString());

        expect(() =>
          resolveRlsFilter(
            'ServiceRequest',
            {
              actorType: 'guest',
              sub: guestA.toString(),
              stayId: stayA.toString(),
              qrToken: 'qr-room-101',
              roomNumber: '101',
            },
            true
          )
        ).toThrow(/cannot modify or delete/i);

        expect(() =>
          resolveRlsFilter(
            'Employee',
            {
              actorType: 'guest',
              sub: guestA.toString(),
              stayId: stayA.toString(),
              qrToken: 'qr-room-101',
              roomNumber: '101',
            },
            false
          )
        ).toThrow(/cannot access staff/i);
      }
    );

    // 3. Department Staff (`housekeeping`) is strictly locked to `department: 'housekeeping'`, own Employee row, and blocked from Chat/Stays/QR
    const hkActor = {
      actorType: 'staff' as const,
      sub: hkStaffId.toString(),
      role: 'department_staff' as const,
      department: DEPARTMENTS.HOUSEKEEPING,
    };
    expect(resolveRlsFilter('ServiceRequest', hkActor, false)).toEqual({
      department: DEPARTMENTS.HOUSEKEEPING,
    });
    expect(String(resolveRlsFilter('Employee', hkActor, false)?._id)).toBe(hkStaffId.toString());
    expect(() => resolveRlsFilter('ChatMessage', hkActor, false)).toThrow(/cannot access ChatMessage/i);
    expect(() => resolveRlsFilter('GuestSession', hkActor, false)).toThrow(/cannot access GuestSession/i);
    expect(() => resolveRlsFilter('QRCode', hkActor, false)).toThrow(/cannot access QRCode/i);

    // 4. Reception cannot list all employee accounts via `GET /api/employees` (403), but CAN read their own row via `GET /api/employees/me`
    const receptionToken = signStaffToken({
      sub: receptionStaffId.toString(),
      email: 'reception@signatureinn.com',
      name: 'Reception User',
      role: ROLES.RECEPTION,
      department: DEPARTMENTS.RECEPTION,
    });

    const forbiddenListRes = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenListRes.status).toBe(403);

    vi.spyOn(EmployeeModel, 'findById').mockResolvedValueOnce(
      new EmployeeModel({
        _id: receptionStaffId,
        name: 'Reception User',
        email: 'reception@signatureinn.com',
        passwordHash: 'hashed-secret-never-exposed',
        role: ROLES.RECEPTION,
        department: DEPARTMENTS.RECEPTION,
        isActive: true,
      })
    );

    const ownProfileRes = await request(app)
      .get('/api/employees/me')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(ownProfileRes.status).toBe(200);
    expect(ownProfileRes.body.data.id).toBe(receptionStaffId.toString());
    expect(ownProfileRes.body.data.passwordHash).toBeUndefined();

    // 5. Public `GET /api/departments?includeInactive=true` ignores `includeInactive` for non-admin callers
    const deptFindSpy = vi.spyOn(DepartmentModel, 'find').mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([
        new DepartmentModel({ code: 'reception', name: 'Reception', isActive: true }),
      ]),
    } as unknown as ReturnType<typeof DepartmentModel.find>);

    const pubDeptRes = await request(app).get('/api/departments?includeInactive=true');
    expect(pubDeptRes.status).toBe(200);
    expect(deptFindSpy).toHaveBeenCalledWith({ isActive: true });
  });

  it('guarantees zero API keys, database URIs, or backend secrets exist anywhere in frontend files', () => {
    const frontendRoot = path.resolve(__dirname, '../../../frontend');
    const forbiddenPatterns = [
      /sk-[a-zA-Z0-9_-]{16,}/,
      /mongodb(?:\+srv)?:\/\//i,
      /OPENAI_API_KEY/,
      /OPENROUTER_API_KEY/,
      /JWT_SECRET/,
      /STAFF_REGISTRATION_CODE/,
    ];

    const leakedFiles: string[] = [];

    const scanDir = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules') continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (
          /\.(ts|tsx|js|jsx|html|css|json|env|example)$/i.test(entry.name) ||
          entry.name.startsWith('.env')
        ) {
          const content = fs.readFileSync(fullPath, 'utf8');
          if (forbiddenPatterns.some((re) => re.test(content))) {
            leakedFiles.push(path.relative(frontendRoot, fullPath));
          }
        }
      }
    };

    scanDir(path.join(frontendRoot, 'src'));
    for (const envFile of ['.env', '.env.example', 'index.html']) {
      const target = path.join(frontendRoot, envFile);
      if (fs.existsSync(target)) {
        const content = fs.readFileSync(target, 'utf8');
        if (forbiddenPatterns.some((re) => re.test(content))) {
          leakedFiles.push(envFile);
        }
      }
    }

    expect(leakedFiles).toEqual([]);
  });
});
