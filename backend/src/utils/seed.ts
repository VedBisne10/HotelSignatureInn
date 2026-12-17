import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { DEPARTMENTS, ROLES } from '../constants';
import { DepartmentModel } from '../modules/departments/departments.model';
import { EmployeeModel, hashStaffPassword } from '../modules/employees/employees.model';
import { GuestSessionModel } from '../modules/guest-sessions/guestsessions.model';
import { KnowledgeItemModel } from '../modules/knowledge-base/knowledgebase.model';
import { QRCodeModel } from '../modules/qr-codes/qrcodes.model';
import { RoomModel } from '../modules/rooms/rooms.model';
import { generateGuestQRCode } from './generateQR';
import { generateSecureQrToken } from './generateToken';
import { logger } from './logger';

export const runSeed = async (): Promise<void> => {
  if (!env.isMongoConfigured) {
    logger.error(
      'Cannot run seed: MONGODB_URI is empty in backend/.env. Add your MongoDB Atlas URI first, then run `npm run seed`.'
    );
    process.exit(1);
  }

  await connectDatabase();

  // 1. Single-Hotel Profile (stored inside `knowledgeitems` with category `hotel_profile`)
  // Migrate any legacy multi-hotel collection doc if it existed, then remove unused extra collections
  const db = mongoose.connection.db;
  let legacyHotel: Record<string, unknown> | null = null;
  if (db) {
    const existingColls = await db.listCollections().toArray();
    const names = new Set(existingColls.map((c) => c.name));
    if (names.has('hotels')) {
      legacyHotel = (await db.collection('hotels').findOne({})) as Record<string, unknown> | null;
      await db.dropCollection('hotels').catch(() => undefined);
    }
    for (const extraColl of ['guestprofiles', 'pushsubscriptions']) {
      if (names.has(extraColl)) {
        await db.dropCollection(extraColl).catch(() => undefined);
      }
    }
  }

  await KnowledgeItemModel.findOneAndUpdate(
    { category: 'hotel_profile' },
    {
      $setOnInsert: {
        category: 'hotel_profile',
        title: 'Hotel Profile',
        content: String(legacyHotel?.name || env.HOTEL_NAME),
        hotelName: String(legacyHotel?.name || env.HOTEL_NAME),
        address: String(legacyHotel?.address || '100 Grand Boulevard, Downtown'),
        phone: String(legacyHotel?.phone || '+1 (555) 019-2834'),
        email: String(legacyHotel?.email || 'concierge@signatureinn.com'),
        wifiSsid: String(legacyHotel?.wifiSsid || 'SignatureInn_Guest_5G'),
        wifiPassword: String(legacyHotel?.wifiPassword || 'WelcomeToSignature2026'),
        checkInTime: String(legacyHotel?.checkInTime || '14:00'),
        checkOutTime: String(legacyHotel?.checkOutTime || '11:00'),
        defaultCurrency: String(legacyHotel?.defaultCurrency || 'USD'),
        isAvailable: true,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // 2. Initial Routing Departments (No hardcoded item lists — GPT-6 Luna decides purely by intent)
  const departmentSeeds = [
    {
      code: DEPARTMENTS.HOUSEKEEPING,
      name: 'Housekeeping',
      description: '',
      contactExtension: '102',
    },
    {
      code: DEPARTMENTS.RESTAURANT,
      name: 'Restaurant & Room Service',
      description: '',
      contactExtension: '103',
    },
    {
      code: DEPARTMENTS.MAINTENANCE,
      name: 'Maintenance & Engineering',
      description: '',
      contactExtension: '104',
    },
    {
      code: DEPARTMENTS.CONCIERGE,
      name: 'Concierge & Bell Desk',
      description: '',
      contactExtension: '105',
    },
    {
      code: DEPARTMENTS.RECEPTION,
      name: 'Reception & Front Desk',
      description: '',
      contactExtension: '100',
    },
  ] as const;

  for (const dept of departmentSeeds) {
    await DepartmentModel.findOneAndUpdate(
      { code: dept.code },
      { ...dept, isActive: true },
      { upsert: true, new: true }
    );
  }

  // 3. Default Staff Accounts (RBAC)
  const defaultPassword = process.env.SEED_STAFF_PASSWORD || 'Signature@123';
  const passwordHash = await hashStaffPassword(defaultPassword);

  const staffSeeds = [
    {
      name: 'System Administrator',
      email: 'admin@signatureinn.com',
      role: ROLES.ADMIN,
    },
    {
      name: 'Front Desk Reception',
      email: 'reception@signatureinn.com',
      role: ROLES.RECEPTION,
      department: DEPARTMENTS.RECEPTION,
    },
    {
      name: 'Housekeeping Desk',
      email: 'housekeeping@signatureinn.com',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.HOUSEKEEPING,
    },
    {
      name: 'Kitchen & Room Service',
      email: 'restaurant@signatureinn.com',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.RESTAURANT,
    },
    {
      name: 'Engineering & Maintenance',
      email: 'maintenance@signatureinn.com',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.MAINTENANCE,
    },
    {
      name: 'Concierge Desk',
      email: 'concierge@signatureinn.com',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.CONCIERGE,
    },
  ] as const;

  for (const staff of staffSeeds) {
    await EmployeeModel.findOneAndUpdate(
      { email: staff.email },
      {
        ...staff,
        passwordHash,
        isActive: true,
      },
      { upsert: true, new: true }
    );
  }

  // 4. Sample Rooms
  const roomSeeds = [
    { roomNumber: '101', floor: 1, roomType: 'deluxe', capacity: 2, status: 'occupied' },
    { roomNumber: '102', floor: 1, roomType: 'standard', capacity: 2, status: 'available' },
    { roomNumber: '103', floor: 1, roomType: 'standard', capacity: 2, status: 'available' },
    { roomNumber: '201', floor: 2, roomType: 'deluxe', capacity: 3, status: 'available' },
    { roomNumber: '202', floor: 2, roomType: 'executive', capacity: 2, status: 'available' },
    { roomNumber: '301', floor: 3, roomType: 'suite', capacity: 4, status: 'available' },
  ] as const;

  const room101Doc = await RoomModel.findOneAndUpdate(
    { roomNumber: '101' },
    { ...roomSeeds[0], isActive: true },
    { upsert: true, new: true }
  );

  for (const room of roomSeeds.slice(1)) {
    await RoomModel.findOneAndUpdate(
      { roomNumber: room.roomNumber },
      { ...room, isActive: true },
      { upsert: true, new: true }
    );
  }

  // 5. Hotel Knowledge Base & Restaurant Menu (Context for OpenAI Module)
  const knowledgeSeeds = [
    {
      category: 'wifi',
      title: 'Guest Wi-Fi Access',
      content: 'Complimentary high-speed Wi-Fi is available across the hotel. Network: SignatureInn_Guest_5G | Password: WelcomeToSignature2026.',
      tags: ['wifi', 'internet', 'password'],
    },
    {
      category: 'timings',
      title: 'Check-In, Check-Out & Facility Timings',
      content:
        'Check-in: 2:00 PM | Check-out: 11:00 AM. Breakfast Buffet: 7:00 AM – 10:30 AM (Ground Floor). In-Room Dining: 24/7. Swimming Pool & Fitness Center: 6:00 AM – 10:00 PM (3rd Floor). Spa: 9:00 AM – 9:00 PM.',
      tags: ['timings', 'hours', 'pool', 'gym', 'breakfast', 'checkout'],
    },
    {
      category: 'policies',
      title: 'Hotel Guest Policies',
      content:
        'All rooms are strictly non-smoking. Quiet hours are 10:00 PM – 7:00 AM. Late check-out is subject to availability via Reception.',
      tags: ['smoking', 'policies', 'late checkout'],
    },
    {
      category: 'restaurant_menu',
      title: 'Classic Chicken Soup',
      content: 'Slow-simmered herb chicken broth with tender shredded chicken, vegetables, and warm artisan bread roll.',
      price: 12,
      currency: 'USD',
      tags: ['soup', 'starter', 'chicken', 'room service'],
    },
    {
      category: 'restaurant_menu',
      title: 'Signature Club Sandwich',
      content: 'Triple-decker toasted sourdough with grilled chicken, crispy turkey bacon, cheddar, lettuce, tomato, and fries.',
      price: 16,
      currency: 'USD',
      tags: ['sandwich', 'lunch', 'dinner', 'fries'],
    },
    {
      category: 'restaurant_menu',
      title: 'Wood-Fired Margherita Pizza',
      content: 'San Marzano tomato sauce, fresh buffalo mozzarella, and sweet basil leaves.',
      price: 18,
      currency: 'USD',
      tags: ['pizza', 'vegetarian', 'dinner'],
    },
    {
      category: 'restaurant_menu',
      title: 'Artisanal Masala Chai / Fresh Coffee Pot',
      content: 'Freshly brewed spiced Indian Masala Chai or Arabica coffee served hot to your room.',
      price: 6,
      currency: 'USD',
      tags: ['tea', 'chai', 'coffee', 'beverage'],
    },
  ] as const;

  for (const item of knowledgeSeeds) {
    await KnowledgeItemModel.findOneAndUpdate(
      { category: item.category, title: item.title },
      { ...item, isAvailable: true, isActive: true },
      { upsert: true, new: true }
    );
  }

  // 6. Demo Active Stay in Room 101 (with unique QR codes per guest member)
  let demoStay = await GuestSessionModel.findOne({ roomNumber: '101', status: 'active' });
  if (!demoStay) {
    const checkOutDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const johnId = new mongoose.Types.ObjectId();
    const maryId = new mongoose.Types.ObjectId();
    const johnToken = generateSecureQrToken();
    const maryToken = generateSecureQrToken();

    demoStay = await GuestSessionModel.create({
      roomNumber: '101',
      roomId: room101Doc._id,
      status: 'active',
      checkInAt: new Date(),
      expectedCheckOutAt: checkOutDate,
      guests: [
        {
          _id: johnId,
          firstName: 'John',
          lastName: 'Winston',
          email: 'john.winston@example.com',
          isPrimary: true,
          qrToken: johnToken,
          preferredLanguage: 'en',
          isActive: true,
        },
        {
          _id: maryId,
          firstName: 'Mary',
          lastName: 'Winston',
          email: 'mary.winston@example.com',
          isPrimary: false,
          qrToken: maryToken,
          preferredLanguage: 'en',
          isActive: true,
        },
      ],
    });

    for (const member of demoStay.guests) {
      const qr = await generateGuestQRCode(member.qrToken);
      await QRCodeModel.create({
        qrToken: member.qrToken,
        stayId: demoStay._id,
        guestMemberId: member._id,
        roomNumber: demoStay.roomNumber,
        guestFirstName: member.firstName,
        guestLastName: member.lastName,
        guestChatUrl: qr.guestChatUrl,
        status: 'active',
        expiresAt: checkOutDate,
      });
    }
  }

  logger.info('Database seed completed successfully!', {
    staffDefaultPassword: defaultPassword,
    demoRoom: '101',
    demoGuests: demoStay.guests.map((g) => ({
      name: `${g.firstName} ${g.lastName}`,
      qrUrl: `${env.FRONTEND_URL}/chat/${g.qrToken}`,
    })),
  });

  await disconnectDatabase();
};

if (require.main === module) {
  runSeed().catch(async (err) => {
    logger.error('Seed failed', { error: err instanceof Error ? err.message : String(err) });
    await disconnectDatabase();
    process.exit(1);
  });
}
