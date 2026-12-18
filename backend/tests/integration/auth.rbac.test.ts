import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { DEPARTMENTS, ROLES } from '../../src/constants';
import { authenticateStaff } from '../../src/middleware/authenticate';
import { authorizeDepartments, authorizeRoles } from '../../src/middleware/authorize';
import { errorHandler } from '../../src/middleware/errorHandler';
import { EmployeeModel, hashStaffPassword } from '../../src/modules/employees/employees.model';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { signStaffToken } from '../../src/utils/generateToken';

describe('Phase 2 Auth, QR Verification, Checkout Revocation & RBAC', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('authenticates valid staff via POST /api/auth/staff/login and rejects bad credentials', async () => {
    const passwordHash = await hashStaffPassword('Signature@123');
    const staffDoc = new EmployeeModel({
      _id: new mongoose.Types.ObjectId(),
      name: 'Reception Agent',
      email: 'reception@signatureinn.com',
      passwordHash,
      role: ROLES.RECEPTION,
      department: DEPARTMENTS.RECEPTION,
      isActive: true,
    });
    vi.spyOn(staffDoc, 'save').mockResolvedValue(staffDoc);

    vi.spyOn(EmployeeModel, 'findOne').mockImplementation(
      () =>
        ({
          select: vi.fn().mockResolvedValue(staffDoc),
        }) as unknown as ReturnType<typeof EmployeeModel.findOne>
    );

    const okRes = await request(app)
      .post('/api/auth/staff/login')
      .send({ email: 'reception@signatureinn.com', password: 'Signature@123' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.token).toBeDefined();
    expect(okRes.body.data.user.role).toBe(ROLES.RECEPTION);

    const badRes = await request(app)
      .post('/api/auth/staff/login')
      .send({ email: 'reception@signatureinn.com', password: 'WrongPassword' });

    expect(badRes.status).toBe(401);
    expect(badRes.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('registers new staff accounts into MongoDB via POST /api/auth/staff/register and blocks duplicates', async () => {
    vi.spyOn(EmployeeModel, 'findOne').mockResolvedValueOnce(null);
    const createSpy = vi
      .spyOn(EmployeeModel, 'create')
      .mockImplementationOnce((async (doc: unknown) => {
        return new EmployeeModel(doc as Record<string, unknown>);
      }) as unknown as typeof EmployeeModel.create);

    const registerRes = await request(app).post('/api/auth/staff/register').send({
      name: 'Priya Sharma',
      email: 'priya@signatureinn.com',
      password: 'Password@123',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.HOUSEKEEPING,
    });

    expect(registerRes.status).toBe(201);
    expect(createSpy).toHaveBeenCalledOnce();
    expect(registerRes.body.data.token).toBeDefined();
    expect(registerRes.body.data.user.email).toBe('priya@signatureinn.com');
    expect(registerRes.body.data.user.department).toBe(DEPARTMENTS.HOUSEKEEPING);
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();

    // Missing department for department_staff returns 400
    const missingDeptRes = await request(app).post('/api/auth/staff/register').send({
      name: 'Missing Dept',
      email: 'missing@signatureinn.com',
      password: 'Password@123',
      role: ROLES.DEPARTMENT_STAFF,
    });
    expect(missingDeptRes.status).toBe(400);

    // Duplicate email returns 409
    vi.spyOn(EmployeeModel, 'findOne').mockResolvedValueOnce(
      new EmployeeModel({
        name: 'Priya Sharma',
        email: 'priya@signatureinn.com',
        passwordHash: 'hashed',
        role: ROLES.DEPARTMENT_STAFF,
        department: DEPARTMENTS.HOUSEKEEPING,
      })
    );

    const dupRes = await request(app).post('/api/auth/staff/register').send({
      name: 'Priya Sharma',
      email: 'priya@signatureinn.com',
      password: 'Password@123',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.HOUSEKEEPING,
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_EMAIL');
  });

  it('verifies Guest QR + Room Number + Last Name and revokes access immediately upon checkout', async () => {
    const stayId = new mongoose.Types.ObjectId();
    const johnId = new mongoose.Types.ObjectId();
    const maryId = new mongoose.Types.ObjectId();
    const qrToken = 'valid-stay-qr-token-room-101';

    const qrDoc = new QRCodeModel({
      qrToken,
      roomNumber: '101',
      guestChatUrl: `http://localhost:5173/chat/${qrToken}`,
      status: 'inactive',
    });

    const stayDoc = new GuestSessionModel({
      _id: stayId,
      roomNumber: '101',
      status: 'active',
      expectedCheckOutAt: new Date(Date.now() + 86400000),
      guests: [
        {
          _id: johnId,
          firstName: 'John',
          lastName: 'Winston',
          isPrimary: true,
          qrToken,
          preferredLanguage: 'en',
          isActive: true,
        },
        {
          _id: maryId,
          firstName: 'Mary',
          lastName: 'Parker',
          isPrimary: false,
          qrToken,
          preferredLanguage: 'es',
          isActive: true,
        },
      ],
    });
    vi.spyOn(stayDoc, 'save').mockResolvedValue(stayDoc);

    vi.spyOn(QRCodeModel, 'findOne').mockResolvedValue(qrDoc);
    vi.spyOn(GuestSessionModel, 'findById').mockResolvedValue(stayDoc);

    // 0. Before check-in (when the room's permanent QR is `inactive`), portal scan & verify are blocked
    const inactiveInspectRes = await request(app).get(`/api/auth/guest/qr/${qrToken}`);
    expect(inactiveInspectRes.status).toBe(410);
    expect(inactiveInspectRes.body.code).toBe('QR_EXPIRED_OR_REVOKED');

    // Simulate Reception checking the guests in -> activates the room's permanent QR
    qrDoc.status = 'active';
    qrDoc.stayId = stayId;
    qrDoc.expiresAt = new Date(Date.now() + 86400000);

    // 0b. Active QR inspect returns bound `roomNumber` so guest UI only needs Last Name
    const inspectRes = await request(app).get(`/api/auth/guest/qr/${qrToken}`);
    expect(inspectRes.status).toBe(200);
    expect(inspectRes.body.data.roomNumber).toBe('101');

    // 0c. Last-name-only login (omitting roomNumber) resolves room automatically from the QR
    const lastNameOnlyRes = await request(app).post('/api/auth/guest/verify').send({
      qrToken,
      lastName: 'Winston',
    });
    expect(lastNameOnlyRes.status).toBe(200);
    expect(lastNameOnlyRes.body.data.session.roomNumber).toBe('101');

    // 1. Wrong room number fails
    const wrongRoomRes = await request(app).post('/api/auth/guest/verify').send({
      qrToken,
      roomNumber: '202',
      lastName: 'Winston',
    });
    expect(wrongRoomRes.status).toBe(401);

    // 2. Wrong last name fails
    const wrongNameRes = await request(app).post('/api/auth/guest/verify').send({
      qrToken,
      roomNumber: '101',
      lastName: 'UnknownName',
    });
    expect(wrongNameRes.status).toBe(401);

    // 3. Matching Room Number + case-insensitive Last Name succeeds
    const verifyRes = await request(app).post('/api/auth/guest/verify').send({
      qrToken,
      roomNumber: '101',
      lastName: 'winston',
    });
    expect(verifyRes.status).toBe(200);
    const guestJwt = verifyRes.body.data.token as string;
    expect(guestJwt).toBeDefined();
    expect(verifyRes.body.data.session.firstName).toBe('John');

    // 4. Second registered guest in the same room can also verify
    const secondMemberRes = await request(app).post('/api/auth/guest/verify').send({
      qrToken,
      roomNumber: '101',
      lastName: 'Parker',
    });
    expect(secondMemberRes.status).toBe(200);
    expect(secondMemberRes.body.data.session.firstName).toBe('Mary');

    // 5. While stay is active, GET /api/auth/me succeeds
    vi.spyOn(QRCodeModel, 'exists').mockResolvedValue({ _id: qrDoc._id });
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValue({ _id: stayDoc._id });

    const activeMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${guestJwt}`);
    expect(activeMeRes.status).toBe(200);
    expect(activeMeRes.body.data.tokenType).toBe('guest');

    // 6. Simulate Reception clicking Check Out -> stayExists becomes null -> JWT immediately revoked
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValue(null);

    const revokedMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${guestJwt}`);
    expect(revokedMeRes.status).toBe(401);
    expect(revokedMeRes.body.code).toBe('GUEST_SESSION_REVOKED');
  });

  it('enforces RBAC role and department boundaries across staff endpoints', async () => {
    const rbacApp = express();
    rbacApp.get(
      '/restaurant-queue',
      authenticateStaff,
      authorizeRoles(ROLES.ADMIN, ROLES.RECEPTION, ROLES.DEPARTMENT_STAFF),
      authorizeDepartments(DEPARTMENTS.RESTAURANT),
      (_req, res) => res.json({ success: true })
    );
    rbacApp.use(errorHandler);

    const housekeepingToken = signStaffToken({
      sub: 'hk-1',
      email: 'hk@signatureinn.com',
      name: 'Housekeeper',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.HOUSEKEEPING,
    });

    const restaurantToken = signStaffToken({
      sub: 'rest-1',
      email: 'chef@signatureinn.com',
      name: 'Chef',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.RESTAURANT,
    });

    const adminToken = signStaffToken({
      sub: 'adm-1',
      email: 'admin@signatureinn.com',
      name: 'Admin',
      role: ROLES.ADMIN,
    });

    const deniedRes = await request(rbacApp)
      .get('/restaurant-queue')
      .set('Authorization', `Bearer ${housekeepingToken}`);
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.code).toBe('DEPARTMENT_FORBIDDEN');

    const allowedDeptRes = await request(rbacApp)
      .get('/restaurant-queue')
      .set('Authorization', `Bearer ${restaurantToken}`);
    expect(allowedDeptRes.status).toBe(200);

    const allowedAdminRes = await request(rbacApp)
      .get('/restaurant-queue')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowedAdminRes.status).toBe(200);
  });
});
