import crypto from 'crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env';
import { DEPARTMENTS, DepartmentCode, ROLES } from '../../constants';
import { runWithSystemRls } from '../../middleware/rlsContext';
import { AuthJwtPayload, GuestJwtPayload, StaffJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import { signGuestToken, signStaffToken } from '../../utils/generateToken';
import { EmployeeModel, hashStaffPassword } from '../employees/employees.model';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { HotelModel } from '../hotels/hotels.model';
import { QRCodeModel } from '../qr-codes/qrcodes.model';
import {
  GuestVerifyInput,
  StaffLoginInput,
  StaffRegisterInput,
} from './auth.validation';

const ensureDatabaseReady = (): void => {
  if (env.isTest) {
    return;
  }
  if (!env.isMongoConfigured) {
    throw new AppError(
      'Database connection is not configured yet. Please set MONGODB_URI in backend/.env and restart the server.',
      503,
      'DATABASE_UNCONFIGURED'
    );
  }
  if (mongoose.connection.readyState !== 1) {
    throw new AppError(
      'MongoDB Atlas is currently disconnected. Please verify your MONGODB_URI and Atlas IP Network Access settings.',
      503,
      'DATABASE_DISCONNECTED'
    );
  }
};

const verifyRegistrationInviteCode = (providedCode?: string): boolean => {
  const expectedHash = crypto
    .createHash('sha256')
    .update(env.STAFF_REGISTRATION_CODE.trim())
    .digest();
  const actualHash = crypto
    .createHash('sha256')
    .update((providedCode || '').trim())
    .digest();
  return crypto.timingSafeEqual(expectedHash, actualHash);
};

export const registerStaff = async (input: StaffRegisterInput) =>
  runWithSystemRls(async () => {
    ensureDatabaseReady();

  if (env.hasStaffRegistrationCode) {
    if (!input.registrationCode || !verifyRegistrationInviteCode(input.registrationCode)) {
      throw new AppError(
        'Invalid or missing staff registration invite code.',
        403,
        'INVALID_REGISTRATION_CODE'
      );
    }
  } else if (env.isProduction && input.role === ROLES.ADMIN) {
    const existingAdminCount = await EmployeeModel.countDocuments({ role: ROLES.ADMIN });
    if (existingAdminCount > 0) {
      throw new AppError(
        'Administrator self-registration in production requires STAFF_REGISTRATION_CODE or creation by an existing Admin.',
        403,
        'REGISTRATION_CODE_REQUIRED'
      );
    }
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await EmployeeModel.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(
      'An account with this email already exists. Please sign in instead.',
      409,
      'DUPLICATE_EMAIL'
    );
  }

  const resolvedDepartment: DepartmentCode | undefined =
    input.role === ROLES.DEPARTMENT_STAFF
      ? (input.department as DepartmentCode)
      : input.role === ROLES.RECEPTION
      ? DEPARTMENTS.RECEPTION
      : undefined;

  const passwordHash = await hashStaffPassword(input.password);

  const created = await EmployeeModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: input.role,
    department: resolvedDepartment,
    phone: input.phone?.trim() || undefined,
    isActive: true,
    lastLoginAt: new Date(),
  });

  const staffId = String(created._id);
  const token = signStaffToken({
    sub: staffId,
    email: created.email,
    name: created.name,
    role: created.role,
    department: created.department,
  });

  return {
    token,
      user: {
        id: staffId,
        name: created.name,
        email: created.email,
        role: created.role,
        department: created.department,
      },
    };
  });

export const loginStaff = async ({ email, password }: StaffLoginInput) =>
  runWithSystemRls(async () => {
    ensureDatabaseReady();

  const normalizedEmail = email.trim().toLowerCase();
  const employee = await EmployeeModel.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!employee) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!employee.isActive) {
    throw new AppError(
      'Your staff account is currently deactivated. Please contact the Administrator.',
      403,
      'ACCOUNT_DISABLED'
    );
  }

  const isPasswordValid = await employee.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  employee.lastLoginAt = new Date();
  await employee.save();

  const staffId = String(employee._id);
  const token = signStaffToken({
    sub: staffId,
    email: employee.email,
    name: employee.name,
    role: employee.role,
    department: employee.department,
  });

  return {
    token,
      user: {
        id: staffId,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        department: employee.department,
      },
    };
  });

export const inspectGuestQrToken = async (qrToken: string) =>
  runWithSystemRls(async () => {
    ensureDatabaseReady();

  const qrRecord = await QRCodeModel.findOne({ qrToken: qrToken.trim() });
  if (!qrRecord) {
    throw new AppError('Invalid QR code. Please scan the QR code provided at Reception.', 404, 'QR_NOT_FOUND');
  }

  const now = new Date();
  if (qrRecord.status !== 'active' || qrRecord.expiresAt <= now) {
    throw new AppError(
      'This QR code has expired or been revoked. Please contact Reception if you are still checked in.',
      410,
      'QR_EXPIRED_OR_REVOKED'
    );
  }

  const stay = await GuestSessionModel.findById(qrRecord.stayId);
  if (!stay || stay.status !== 'active') {
    throw new AppError(
      'Your stay has already been checked out. Thank you for staying with us!',
      410,
      'STAY_CHECKED_OUT'
    );
  }

  let resolvedHotelName = env.HOTEL_NAME;
  const canQueryHotel =
    mongoose.connection.readyState === 1 ||
    'mock' in (HotelModel.findOne as unknown as Record<string, unknown>);
  if (canQueryHotel) {
    try {
      const hotel = await HotelModel.findOne({ isActive: true }).select('name');
      if (hotel?.name?.trim()) {
        resolvedHotelName = hotel.name.trim();
      }
    } catch {
      // Fall back to configured HOTEL_NAME
    }
  }

    return {
      valid: true,
      hotelName: resolvedHotelName,
      expiresAt: qrRecord.expiresAt,
    };
  });

export const verifyGuestQrAccess = async ({
  qrToken,
  roomNumber,
  lastName,
}: GuestVerifyInput) =>
  runWithSystemRls(async () => {
    ensureDatabaseReady();

  const qrRecord = await QRCodeModel.findOne({ qrToken: qrToken.trim() });
  if (!qrRecord) {
    throw new AppError('Invalid QR code.', 401, 'INVALID_QR_TOKEN');
  }

  const now = new Date();
  if (qrRecord.status !== 'active' || qrRecord.expiresAt <= now) {
    throw new AppError(
      'This QR code has expired upon check-out or been revoked by Reception.',
      410,
      'QR_EXPIRED_OR_REVOKED'
    );
  }

  const stay = await GuestSessionModel.findById(qrRecord.stayId);
  if (!stay || stay.status !== 'active') {
    throw new AppError(
      'Your stay has been checked out. Please contact Reception for assistance.',
      410,
      'STAY_CHECKED_OUT'
    );
  }

  const normalizedRoom = roomNumber.trim().toLowerCase();
  if (stay.roomNumber.trim().toLowerCase() !== normalizedRoom) {
    throw new AppError(
      'Room number or last name does not match this QR code.',
      401,
      'INVALID_GUEST_CREDENTIALS'
    );
  }

  const normalizedLastName = lastName.trim().toLowerCase();

  // Prefer the exact guest member assigned to this QR code, falling back to any active
  // registered guest member sharing the same stay whose last name matches.
  const qrAssignedMember = stay.guests.find(
    (g) =>
      String(g._id) === String(qrRecord.guestMemberId) &&
      g.isActive &&
      g.lastName.trim().toLowerCase() === normalizedLastName
  );

  const matchedMember =
    qrAssignedMember ||
    stay.guests.find(
      (g) => g.isActive && g.lastName.trim().toLowerCase() === normalizedLastName
    );

  if (!matchedMember) {
    throw new AppError(
      'Room number or last name does not match this QR code.',
      401,
      'INVALID_GUEST_CREDENTIALS'
    );
  }

  matchedMember.lastVerifiedAt = now;
  await stay.save();

  const guestId = String(matchedMember._id);
  const stayId = String(stay._id);

  const token = signGuestToken({
    sub: guestId,
    stayId,
    qrToken: qrRecord.qrToken,
    roomNumber: stay.roomNumber,
    firstName: matchedMember.firstName,
    lastName: matchedMember.lastName,
    preferredLanguage: matchedMember.preferredLanguage,
  });

  return {
    token,
      session: {
        guestId,
        stayId,
        qrToken: qrRecord.qrToken,
        roomNumber: stay.roomNumber,
        firstName: matchedMember.firstName,
        lastName: matchedMember.lastName,
        preferredLanguage: matchedMember.preferredLanguage,
        expectedCheckOutAt: stay.expectedCheckOutAt,
      },
    };
  });

export const validateActiveGuestSession = async (
  payload: GuestJwtPayload
): Promise<boolean> =>
  runWithSystemRls(async () => {
    if (!env.isMongoConfigured && !env.isTest) {
      return false;
    }

    const now = new Date();
    const [qrExists, stayExists] = await Promise.all([
      QRCodeModel.exists({
        qrToken: payload.qrToken,
        stayId: payload.stayId,
        status: 'active',
        expiresAt: { $gt: now },
      }),
      GuestSessionModel.exists({
        _id: payload.stayId,
        status: 'active',
      }),
    ]);

    return Boolean(qrExists && stayExists);
  });

export const validateActiveStaffSession = async (
  payload: StaffJwtPayload
): Promise<StaffJwtPayload | null> =>
  runWithSystemRls(async () => {
    if (mongoose.connection.readyState !== 1) {
      return payload;
    }

    if (!mongoose.isValidObjectId(payload.sub)) {
      return null;
    }

    const employee = await EmployeeModel.findById(payload.sub);
    if (!employee || !employee.isActive) {
      return null;
    }

    return {
      ...payload,
      role: employee.role,
      department: employee.department,
      email: employee.email,
      name: employee.name,
    };
  });

export const getAuthenticatedProfile = async (authPayload: AuthJwtPayload) =>
  runWithSystemRls(async () => {
    ensureDatabaseReady();

  if (authPayload.tokenType === 'staff') {
    const employee = await EmployeeModel.findById(authPayload.sub);
    if (!employee || !employee.isActive) {
      throw new AppError('Staff account is no longer active.', 401, 'STAFF_ACCOUNT_INACTIVE');
    }

    return {
      tokenType: 'staff' as const,
      user: {
        id: String(employee._id),
        name: employee.name,
        email: employee.email,
        role: employee.role,
        department: employee.department,
      },
    };
  }

  const stay = await GuestSessionModel.findById(authPayload.stayId);
  if (!stay || stay.status !== 'active') {
    throw new AppError('Your stay session has ended.', 401, 'GUEST_SESSION_REVOKED');
  }

  const member = stay.guests.find((g) => String(g._id) === authPayload.sub && g.isActive);
  if (!member) {
    throw new AppError('Guest access has been revoked.', 401, 'GUEST_SESSION_REVOKED');
  }

  return {
    tokenType: 'guest' as const,
      session: {
        guestId: String(member._id),
        stayId: String(stay._id),
        qrToken: authPayload.qrToken,
        roomNumber: stay.roomNumber,
        firstName: member.firstName,
        lastName: member.lastName,
        preferredLanguage: member.preferredLanguage,
        expectedCheckOutAt: stay.expectedCheckOutAt,
      },
    };
  });
