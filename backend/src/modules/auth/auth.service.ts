import { env } from '../../config/env';
import { AuthJwtPayload, GuestJwtPayload } from '../../types/auth.types';
import { AppError } from '../../utils/apiResponse';
import { signGuestToken, signStaffToken } from '../../utils/generateToken';
import { EmployeeModel } from '../employees/employees.model';
import { GuestSessionModel } from '../guest-sessions/guestsessions.model';
import { QRCodeModel } from '../qr-codes/qrcodes.model';
import { GuestVerifyInput, StaffLoginInput } from './auth.validation';

const ensureDatabaseReady = (): void => {
  if (!env.isMongoConfigured && !env.isTest) {
    throw new AppError(
      'Database connection is not configured yet. Please set MONGODB_URI in backend/.env.',
      503,
      'DATABASE_UNCONFIGURED'
    );
  }
};

export const loginStaff = async ({ email, password }: StaffLoginInput) => {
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
};

export const inspectGuestQrToken = async (qrToken: string) => {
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

  return {
    valid: true,
    hotelName: env.HOTEL_NAME,
    expiresAt: qrRecord.expiresAt,
  };
};

export const verifyGuestQrAccess = async ({
  qrToken,
  roomNumber,
  lastName,
}: GuestVerifyInput) => {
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
};

export const validateActiveGuestSession = async (
  payload: GuestJwtPayload
): Promise<boolean> => {
  if (!env.isMongoConfigured && !env.isTest) {
    return false;
  }

  const now = new Date();
  const [qrExists, stayExists] = await Promise.all([
    QRCodeModel.exists({
      qrToken: payload.qrToken,
      status: 'active',
      expiresAt: { $gt: now },
    }),
    GuestSessionModel.exists({
      _id: payload.stayId,
      status: 'active',
    }),
  ]);

  return Boolean(qrExists && stayExists);
};

export const getAuthenticatedProfile = async (authPayload: AuthJwtPayload) => {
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
};
