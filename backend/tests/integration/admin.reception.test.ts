import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { DEPARTMENTS, REQUEST_STATUS, ROLES } from '../../src/constants';
import { ChatMessageModel } from '../../src/modules/chat/chat.model';
import { DepartmentModel } from '../../src/modules/departments/departments.model';
import { EmployeeModel } from '../../src/modules/employees/employees.model';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { HotelTimingModel, MenuImageModel } from '../../src/modules/hotels/hotels.model';
import { KnowledgeItemModel } from '../../src/modules/knowledge-base/knowledgebase.model';
import { getFormattedKnowledgeContextForAI } from '../../src/modules/knowledge-base/knowledgebase.service';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { ServiceRequestModel } from '../../src/modules/requests/requests.model';
import { RoomModel } from '../../src/modules/rooms/rooms.model';
import { signGuestToken, signStaffToken } from '../../src/utils/generateToken';

describe('Phase 3 Admin & Reception APIs + QR Generation', () => {
  const app = createApp();

  const adminId = new mongoose.Types.ObjectId().toString();
  const adminToken = signStaffToken({
    sub: adminId,
    email: 'admin@signatureinn.com',
    name: 'Admin User',
    role: ROLES.ADMIN,
  });

  const receptionToken = signStaffToken({
    sub: new mongoose.Types.ObjectId().toString(),
    email: 'reception@signatureinn.com',
    name: 'Reception Desk',
    role: ROLES.RECEPTION,
    department: DEPARTMENTS.RECEPTION,
  });

  const housekeepingToken = signStaffToken({
    sub: new mongoose.Types.ObjectId().toString(),
    email: 'hk@signatureinn.com',
    name: 'Housekeeping Staff',
    role: ROLES.DEPARTMENT_STAFF,
    department: DEPARTMENTS.HOUSEKEEPING,
  });

  const restaurantToken = signStaffToken({
    sub: new mongoose.Types.ObjectId().toString(),
    email: 'chef@signatureinn.com',
    name: 'Restaurant Staff',
    role: ROLES.DEPARTMENT_STAFF,
    department: DEPARTMENTS.RESTAURANT,
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('activates the permanent room QR code on check-in for all room guests and blocks non-reception staff', async () => {
    const checkOutDate = new Date(Date.now() + 2 * 86400000).toISOString();

    // Housekeeping staff cannot check guests in
    const forbiddenRes = await request(app)
      .post('/api/guest-sessions/check-in')
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({
        roomNumber: '101',
        expectedCheckOutAt: checkOutDate,
        guests: [{ firstName: 'John', lastName: 'Winston' }],
      });
    expect(forbiddenRes.status).toBe(403);

    const permanentRoomQr = new QRCodeModel({
      qrToken: 'permanent-room-101-qr-token',
      roomNumber: '101',
      guestChatUrl: 'http://localhost:5173/chat/permanent-room-101-qr-token',
      status: 'inactive',
    });
    vi.spyOn(permanentRoomQr, 'save').mockResolvedValue(permanentRoomQr);

    vi.spyOn(GuestSessionModel, 'findOne').mockResolvedValueOnce(null);
    vi.spyOn(RoomModel, 'findOneAndUpdate').mockResolvedValueOnce(null);
    vi.spyOn(QRCodeModel, 'findOne').mockResolvedValueOnce(permanentRoomQr);
    vi.spyOn(GuestSessionModel, 'create').mockImplementationOnce((async (doc: unknown) => {
      return new GuestSessionModel(doc as Record<string, unknown>);
    }) as unknown as typeof GuestSessionModel.create);

    const checkInRes = await request(app)
      .post('/api/guest-sessions/check-in')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        roomNumber: '101',
        expectedCheckOutAt: checkOutDate,
        guests: [
          { firstName: 'John', lastName: 'Winston' },
          { firstName: 'Mary', lastName: 'Parker' },
        ],
      });

    expect(checkInRes.status).toBe(201);
    expect(checkInRes.body.data.qrCodes).toHaveLength(1);
    const [roomQr] = checkInRes.body.data.qrCodes;
    expect(roomQr.qrToken).toBe('permanent-room-101-qr-token');
    expect(roomQr.status).toBe('active');
    expect(roomQr.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(checkInRes.body.data.stay.guests[0].qrToken).toBe('permanent-room-101-qr-token');
    expect(checkInRes.body.data.stay.guests[1].qrToken).toBe('permanent-room-101-qr-token');
  });

  it('checks out an active stay and returns the permanent room QR code to inactive standby', async () => {
    const stayDoc = new GuestSessionModel({
      roomNumber: '101',
      status: 'active',
      expectedCheckOutAt: new Date(Date.now() + 86400000),
      guests: [
        {
          firstName: 'John',
          lastName: 'Winston',
          isPrimary: true,
          qrToken: 'permanent-room-101-qr-token',
          preferredLanguage: 'en',
          isActive: true,
        },
      ],
    });
    vi.spyOn(stayDoc, 'save').mockResolvedValue(stayDoc);
    vi.spyOn(GuestSessionModel, 'findById').mockResolvedValueOnce(stayDoc);
    const qrDeactivateSpy = vi.spyOn(QRCodeModel, 'updateMany').mockResolvedValueOnce({
      acknowledged: true,
      modifiedCount: 1,
      matchedCount: 1,
      upsertedCount: 0,
      upsertedId: null,
    });
    vi.spyOn(RoomModel, 'findOneAndUpdate').mockResolvedValueOnce(null);

    const res = await request(app)
      .post(`/api/guest-sessions/${stayDoc._id}/check-out`)
      .set('Authorization', `Bearer ${receptionToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.stay.status).toBe('checked_out');
    expect(res.body.data.revokedQrCount).toBe(1);
    expect(stayDoc.guests[0].isActive).toBe(false);
    expect(qrDeactivateSpy.mock.calls[0]?.[1]).toMatchObject({
      $set: expect.objectContaining({ status: 'inactive' }),
    });
  });

  it('lists permanent room QR codes for Reception & Admin and restricts QR regeneration to Admin', async () => {
    const room101 = new RoomModel({
      roomNumber: '101',
      floor: 1,
      roomType: 'deluxe',
      status: 'available',
      isActive: true,
    });
    const room101Qr = new QRCodeModel({
      qrToken: 'permanent-room-101-qr-token',
      roomNumber: '101',
      guestChatUrl: 'http://localhost:5173/chat/permanent-room-101-qr-token',
      status: 'inactive',
    });
    vi.spyOn(room101Qr, 'save').mockResolvedValue(room101Qr);
    vi.spyOn(RoomModel, 'find').mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([room101]),
    } as unknown as ReturnType<typeof RoomModel.find>);
    vi.spyOn(GuestSessionModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockResolvedValue([]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);
    vi.spyOn(QRCodeModel, 'findOne').mockResolvedValue(room101Qr);

    const listRes = await request(app)
      .get('/api/qr-codes/rooms')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].roomNumber).toBe('101');
    expect(listRes.body.data[0].status).toBe('inactive');
    expect(listRes.body.data[0].qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

    // Reception cannot regenerate a permanent room QR code
    const forbiddenRegen = await request(app)
      .post('/api/qr-codes/room/101/regenerate')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenRegen.status).toBe(403);

    // Admin can regenerate a room's permanent QR code if a physical room card is replaced
    vi.spyOn(GuestSessionModel, 'findOne').mockResolvedValueOnce(null);
    const adminRegen = await request(app)
      .post('/api/qr-codes/room/101/regenerate')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRegen.status).toBe(200);
    expect(adminRegen.body.data.roomNumber).toBe('101');
    expect(adminRegen.body.data.qrToken).not.toBe('permanent-room-101-qr-token');
  });

  it('creates Knowledge Base / Restaurant Menu items and formats AI context', async () => {
    const menuDoc = new KnowledgeItemModel({
      category: 'restaurant_menu',
      title: 'Chicken Soup',
      content: 'Herb chicken broth with warm bread',
      price: 12,
      currency: 'USD',
      isAvailable: true,
      isActive: true,
    });

    vi.spyOn(KnowledgeItemModel, 'create').mockResolvedValueOnce(
      menuDoc as unknown as Awaited<ReturnType<typeof KnowledgeItemModel.create>>
    );

    const createRes = await request(app)
      .post('/api/knowledge-base')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        category: 'restaurant_menu',
        title: 'Chicken Soup',
        content: 'Herb chicken broth with warm bread',
        price: 12,
        currency: 'USD',
      });

    expect(createRes.status).toBe(201);

    vi.spyOn(KnowledgeItemModel, 'find').mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([menuDoc]),
    } as unknown as ReturnType<typeof KnowledgeItemModel.find>);

    const formatted = await getFormattedKnowledgeContextForAI();
    expect(formatted).toContain('[RESTAURANT MENU | Available] Chicken Soup - USD 12');
  });

  it('prevents Admin self-deactivation and creates sanitized staff accounts', async () => {
    const selfDeactivateRes = await request(app)
      .patch(`/api/employees/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(selfDeactivateRes.status).toBe(400);
    expect(selfDeactivateRes.body.code).toBe('CANNOT_DEACTIVATE_SELF');

    vi.spyOn(EmployeeModel, 'findOne').mockResolvedValueOnce(null);
    vi.spyOn(EmployeeModel, 'create').mockImplementationOnce((async (doc: unknown) => {
      return new EmployeeModel(doc as Record<string, unknown>);
    }) as unknown as typeof EmployeeModel.create);

    const createStaffRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Maintenance Tech',
        email: 'tech@signatureinn.com',
        password: 'Password@123',
        role: ROLES.DEPARTMENT_STAFF,
        department: DEPARTMENTS.MAINTENANCE,
      });

    expect(createStaffRes.status).toBe(201);
    expect(createStaffRes.body.data.passwordHash).toBeUndefined();
    expect(createStaffRes.body.data.department).toBe(DEPARTMENTS.MAINTENANCE);
  });

  it('enforces department scoping on status updates and supports one-click ticket reassignment', async () => {
    const ticketDoc = new ServiceRequestModel({
      stayId: new mongoose.Types.ObjectId(),
      roomNumber: '101',
      guestName: 'Mr. Winston',
      department: DEPARTMENTS.RESTAURANT,
      summaryText: 'Order generated: Chicken Soup for Room No: 101 / Mr. Winston',
      originalGuestText: 'Can I get a chicken soup?',
      status: REQUEST_STATUS.PENDING,
    });
    vi.spyOn(ticketDoc, 'save').mockResolvedValue(ticketDoc);
    vi.spyOn(ServiceRequestModel, 'findById').mockResolvedValue(ticketDoc);

    // Housekeeping staff cannot update a Restaurant ticket
    const deniedUpdate = await request(app)
      .patch(`/api/requests/${ticketDoc._id}/status`)
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ status: REQUEST_STATUS.IN_PROGRESS });
    expect(deniedUpdate.status).toBe(403);
    expect(deniedUpdate.body.code).toBe('DEPARTMENT_FORBIDDEN');

    // Restaurant staff can update their own department's ticket
    const okUpdate = await request(app)
      .patch(`/api/requests/${ticketDoc._id}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: REQUEST_STATUS.IN_PROGRESS });
    expect(okUpdate.status).toBe(200);
    expect(okUpdate.body.data.status).toBe(REQUEST_STATUS.IN_PROGRESS);

    // Reception/Admin can reassign a ticket to another department with one click
    const reassignRes = await request(app)
      .patch(`/api/requests/${ticketDoc._id}/reassign`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ department: DEPARTMENTS.CONCIERGE, priority: 'high' });

    expect(reassignRes.status).toBe(200);
    expect(reassignRes.body.data.department).toBe(DEPARTMENTS.CONCIERGE);
    expect(reassignRes.body.data.reassignedFrom).toBe(DEPARTMENTS.RESTAURANT);
    expect(reassignRes.body.data.status).toBe(REQUEST_STATUS.PENDING);
  });

  it('allows only Admin to delete individual requests, bulk-clear requests, and clear room chat transcripts', async () => {
    const stayId = new mongoose.Types.ObjectId();
    const ticketDoc = new ServiceRequestModel({
      stayId,
      roomNumber: '101',
      guestName: 'Mr. Winston',
      department: DEPARTMENTS.HOUSEKEEPING,
      summaryText: 'Request generated: Extra towels for Room No: 101 / Mr. Winston',
      originalGuestText: 'Need extra towels',
      status: REQUEST_STATUS.COMPLETED,
    });

    const chatMsgDoc = new ChatMessageModel({
      stayId,
      sender: 'guest',
      text: 'Can you bring extra pillows?',
      detectedLanguage: 'en',
    });

    // Reception cannot delete single chat messages, chat transcripts, or requests (Admin-only)
    const forbiddenSingleMsgDel = await request(app)
      .delete(`/api/chat/message/${chatMsgDoc._id}`)
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenSingleMsgDel.status).toBe(403);

    const forbiddenChatDel = await request(app)
      .delete(`/api/chat/stay/${stayId}`)
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenChatDel.status).toBe(403);

    const forbiddenReqDel = await request(app)
      .delete(`/api/requests/${ticketDoc._id}`)
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenReqDel.status).toBe(403);

    // Admin can delete a single chat message
    vi.spyOn(ChatMessageModel, 'findByIdAndDelete').mockResolvedValueOnce(chatMsgDoc);
    const adminSingleMsgDel = await request(app)
      .delete(`/api/chat/message/${chatMsgDoc._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSingleMsgDel.status).toBe(200);
    expect(adminSingleMsgDel.body.data.messageId).toBe(String(chatMsgDoc._id));
    expect(adminSingleMsgDel.body.data.stayId).toBe(String(stayId));

    // Admin can delete a room's chat transcript
    vi.spyOn(ChatMessageModel, 'deleteMany').mockResolvedValueOnce({
      acknowledged: true,
      deletedCount: 6,
    });
    const adminChatDel = await request(app)
      .delete(`/api/chat/stay/${stayId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminChatDel.status).toBe(200);
    expect(adminChatDel.body.data.deletedCount).toBe(6);

    // Admin can delete a single request card
    vi.spyOn(ServiceRequestModel, 'findByIdAndDelete').mockResolvedValueOnce(ticketDoc);
    const adminSingleDel = await request(app)
      .delete(`/api/requests/${ticketDoc._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSingleDel.status).toBe(200);
    expect(adminSingleDel.body.data.requestId).toBe(String(ticketDoc._id));

    // Admin can bulk-clear requests
    vi.spyOn(ServiceRequestModel, 'deleteMany').mockResolvedValueOnce({
      acknowledged: true,
      deletedCount: 4,
    });
    const adminBulkClear = await request(app)
      .delete('/api/requests/clear?scope=all')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBulkClear.status).toBe(200);
    expect(adminBulkClear.body.data.deletedCount).toBe(4);
  });

  it('allows only Admin to upload Menu Images (>32KB) and manage structured Activity/From/To/Details Timings visible to checked-in Guests', async () => {
    const stayId = new mongoose.Types.ObjectId();
    const guestId = new mongoose.Types.ObjectId();
    const guestToken = signGuestToken({
      sub: guestId.toString(),
      stayId: stayId.toString(),
      qrToken: 'guest-menu-qr-101',
      roomNumber: '101',
      firstName: 'John',
      lastName: 'Winston',
      preferredLanguage: 'en',
    });

    vi.spyOn(QRCodeModel, 'exists').mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    vi.spyOn(GuestSessionModel, 'exists').mockResolvedValue({ _id: stayId });

    // Create a ~64KB valid base64 PNG payload to verify the 8MB menu-image upload limit works alongside global 32KB protection
    const largeBase64Chunk = 'A'.repeat(65536);
    const sampleMenuDataUrl = `data:image/png;base64,${largeBase64Chunk}`;

    // Non-admin staff cannot upload menu images
    const forbiddenUpload = await request(app)
      .post('/api/hotels/menu-images')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ title: 'Main Dining Menu', imageDataUrl: sampleMenuDataUrl });
    expect(forbiddenUpload.status).toBe(403);

    vi.spyOn(MenuImageModel, 'countDocuments').mockResolvedValueOnce(0);
    const savedMenuDoc = new MenuImageModel({
      title: 'Main Dining Menu - Page 1',
      imageDataUrl: sampleMenuDataUrl,
      sortOrder: 0,
      isActive: true,
    });
    vi.spyOn(MenuImageModel, 'create').mockResolvedValueOnce(
      savedMenuDoc as unknown as Awaited<ReturnType<typeof MenuImageModel.create>>
    );

    // Admin uploads menu image
    const uploadRes = await request(app)
      .post('/api/hotels/menu-images')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Main Dining Menu - Page 1',
        imageDataUrl: sampleMenuDataUrl,
      });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.title).toBe('Main Dining Menu - Page 1');

    // Checked-in guest retrieves menu images on their Menu page
    vi.spyOn(MenuImageModel, 'find').mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([savedMenuDoc]),
    } as unknown as ReturnType<typeof MenuImageModel.find>);

    const guestMenuRes = await request(app)
      .get('/api/hotels/menu-images')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(guestMenuRes.status).toBe(200);
    expect(guestMenuRes.body.data).toHaveLength(1);
    expect(guestMenuRes.body.data[0].title).toBe('Main Dining Menu - Page 1');

    // Structured Hotel Timings: non-admin rejected, Admin creates Activity / From / To / Details
    const forbiddenTiming = await request(app)
      .post('/api/hotels/timings')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        activity: 'Breakfast Buffet',
        fromTime: '7:00 AM',
        toTime: '10:30 AM',
        details: 'Ground Floor Grand Dining Room',
      });
    expect(forbiddenTiming.status).toBe(403);

    vi.spyOn(HotelTimingModel, 'countDocuments').mockResolvedValueOnce(0);
    const savedTimingDoc = new HotelTimingModel({
      activity: 'Breakfast Buffet',
      fromTime: '7:00 AM',
      toTime: '10:30 AM',
      details: 'Ground Floor Grand Dining Room',
      sortOrder: 0,
      isActive: true,
    });
    vi.spyOn(HotelTimingModel, 'create').mockResolvedValueOnce(
      savedTimingDoc as unknown as Awaited<ReturnType<typeof HotelTimingModel.create>>
    );

    const createTimingRes = await request(app)
      .post('/api/hotels/timings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        activity: 'Breakfast Buffet',
        fromTime: '7:00 AM',
        toTime: '10:30 AM',
        details: 'Ground Floor Grand Dining Room',
      });
    expect(createTimingRes.status).toBe(201);
    expect(createTimingRes.body.data.activity).toBe('Breakfast Buffet');
    expect(createTimingRes.body.data.fromTime).toBe('7:00 AM');
    expect(createTimingRes.body.data.toTime).toBe('10:30 AM');

    // Checked-in guest reads structured timings
    vi.spyOn(HotelTimingModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([savedTimingDoc]),
    } as unknown as ReturnType<typeof HotelTimingModel.find>);

    const guestTimingsRes = await request(app)
      .get('/api/hotels/timings')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(guestTimingsRes.status).toBe(200);
    expect(guestTimingsRes.body.data).toHaveLength(1);
    expect(guestTimingsRes.body.data[0].details).toBe('Ground Floor Grand Dining Room');

    // AI Knowledge context also includes Admin's structured timings
    vi.spyOn(KnowledgeItemModel, 'find').mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([]),
    } as unknown as ReturnType<typeof KnowledgeItemModel.find>);

    const aiContext = await getFormattedKnowledgeContextForAI();
    expect(aiContext).toContain(
      '[TIMINGS] Breakfast Buffet: 7:00 AM to 10:30 AM (Ground Floor Grand Dining Room)'
    );
  });

  it('allows Admin to dynamically create and delete custom departments while protecting Reception', async () => {
    // Non-admin cannot create departments
    const forbiddenCreate = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ name: 'Spa & Wellness' });
    expect(forbiddenCreate.status).toBe(403);

    vi.spyOn(DepartmentModel, 'findOne').mockResolvedValueOnce(null);
    vi.spyOn(DepartmentModel, 'create').mockImplementationOnce((async (doc: unknown) => {
      return new DepartmentModel(doc as Record<string, unknown>);
    }) as unknown as typeof DepartmentModel.create);

    const createRes = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Spa & Wellness' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.code).toBe('spa_and_wellness');
    expect(createRes.body.data.name).toBe('Spa & Wellness');

    // Reception desk cannot be deleted
    const protectReceptionRes = await request(app)
      .delete('/api/departments/reception')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(protectReceptionRes.status).toBe(400);
    expect(protectReceptionRes.body.code).toBe('CANNOT_DELETE_RECEPTION');

    // Custom department can be deleted by Admin
    vi.spyOn(DepartmentModel, 'findOneAndDelete').mockResolvedValueOnce(
      new DepartmentModel({ code: 'spa_and_wellness', name: 'Spa & Wellness' })
    );
    const delCustomRes = await request(app)
      .delete('/api/departments/spa_and_wellness')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCustomRes.status).toBe(200);
    expect(delCustomRes.body.data.deleted).toBe(true);
  });

  it('allows only Admin to configure hotel floors & rooms layout and serves it to Reception', async () => {
    const sampleLayoutPayload = {
      totalFloors: 2,
      totalRooms: 3,
      rooms: [
        { roomNumber: '1001', floor: 1, roomType: 'deluxe', capacity: 2 },
        { roomNumber: '1002', floor: 1, roomType: 'standard', capacity: 2 },
        { roomNumber: '2001', floor: 2, roomType: 'suite', capacity: 3 },
      ],
    };

    // Reception cannot overwrite hotel room layout
    const forbiddenSave = await request(app)
      .put('/api/rooms/layout')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send(sampleLayoutPayload);
    expect(forbiddenSave.status).toBe(403);

    // Admin cannot save duplicate room numbers
    const duplicateSave = await request(app)
      .put('/api/rooms/layout')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        totalFloors: 1,
        totalRooms: 2,
        rooms: [
          { roomNumber: '1001', floor: 1, roomType: 'standard', capacity: 2 },
          { roomNumber: '1001', floor: 1, roomType: 'deluxe', capacity: 2 },
        ],
      });
    expect(duplicateSave.status).toBe(400);
    expect(duplicateSave.body.code).toBe('DUPLICATE_ROOM_NUMBER');

    const savedRoomDocs = sampleLayoutPayload.rooms.map(
      (r) => new RoomModel({ ...r, status: r.roomNumber === '1001' ? 'occupied' : 'available', isActive: true })
    );
    const hotelDoc = new KnowledgeItemModel({
      category: 'hotel_profile',
      title: 'Hotel Profile',
      content: 'Hotel Signature Inn',
      hotelName: 'Hotel Signature Inn',
      totalFloors: 2,
      totalRooms: 3,
      isActive: true,
    });
    vi.spyOn(hotelDoc, 'save').mockResolvedValue(hotelDoc);
    vi.spyOn(GuestSessionModel, 'find').mockReturnValue({
      select: vi.fn().mockResolvedValue([{ roomNumber: '1001' }]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);
    vi.spyOn(RoomModel, 'deleteMany').mockResolvedValueOnce({
      acknowledged: true,
      deletedCount: 0,
    });
    vi.spyOn(RoomModel, 'findOneAndUpdate').mockResolvedValue(savedRoomDocs[0]);
    vi.spyOn(KnowledgeItemModel, 'findOne').mockImplementation(
      (() => {
        const queryLike = Promise.resolve(hotelDoc) as unknown as {
          select: ReturnType<typeof vi.fn>;
        };
        queryLike.select = vi.fn().mockResolvedValue(hotelDoc);
        return queryLike;
      }) as unknown as typeof KnowledgeItemModel.findOne
    );
    vi.spyOn(RoomModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue(savedRoomDocs),
    } as unknown as ReturnType<typeof RoomModel.find>);

    const adminSaveRes = await request(app)
      .put('/api/rooms/layout')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleLayoutPayload);

    expect(adminSaveRes.status).toBe(200);
    expect(adminSaveRes.body.data.totalFloors).toBe(2);
    expect(adminSaveRes.body.data.totalRooms).toBe(3);
    expect(adminSaveRes.body.data.rooms.map((r: { roomNumber: string }) => r.roomNumber)).toEqual([
      '1001',
      '1002',
      '2001',
    ]);

    // Reception fetches layout for theatre-seat booking board
    const receptionLayoutRes = await request(app)
      .get('/api/rooms/layout')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(receptionLayoutRes.status).toBe(200);
    expect(receptionLayoutRes.body.data.totalFloors).toBe(2);
    expect(receptionLayoutRes.body.data.rooms[0].status).toBe('occupied');
    expect(receptionLayoutRes.body.data.rooms[1].status).toBe('available');
  });

  it('allows only Admin to clear all floors and rooms when no rooms are occupied', async () => {
    // Non-admin staff cannot clear hotel layout
    const forbiddenClear = await request(app)
      .delete('/api/rooms/layout')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(forbiddenClear.status).toBe(403);

    // Blocked if any room currently has an active checked-in guest
    vi.spyOn(GuestSessionModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockResolvedValue([{ roomNumber: '1001' }]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);

    const blockedClear = await request(app)
      .delete('/api/rooms/layout')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedClear.status).toBe(400);
    expect(blockedClear.body.code).toBe('OCCUPIED_ROOM_CANNOT_BE_REMOVED');

    // Stale RoomModel status='occupied' with 0 active GuestSessions reconciles to 'available'
    vi.spyOn(GuestSessionModel, 'find').mockReturnValue({
      select: vi.fn().mockResolvedValue([]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);
    const roomFindSpy = vi.spyOn(RoomModel, 'find');
    roomFindSpy.mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([
        new RoomModel({ roomNumber: '201', floor: 2, status: 'occupied', isActive: true }),
      ]),
    } as unknown as ReturnType<typeof RoomModel.find>);
    const hotelDoc = new KnowledgeItemModel({
      category: 'hotel_profile',
      title: 'Hotel Profile',
      content: 'Hotel Signature Inn',
      hotelName: 'Hotel Signature Inn',
      totalFloors: 2,
      totalRooms: 3,
      isActive: true,
    });
    vi.spyOn(hotelDoc, 'save').mockResolvedValue(hotelDoc);
    vi.spyOn(KnowledgeItemModel, 'findOne').mockImplementation(
      (() => {
        const queryLike = Promise.resolve(hotelDoc) as unknown as {
          select: ReturnType<typeof vi.fn>;
        };
        queryLike.select = vi.fn().mockResolvedValue(hotelDoc);
        return queryLike;
      }) as unknown as typeof KnowledgeItemModel.findOne
    );

    const reconciledLayout = await request(app)
      .get('/api/rooms/layout')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(reconciledLayout.status).toBe(200);
    expect(reconciledLayout.body.data.rooms[0].roomNumber).toBe('201');
    expect(reconciledLayout.body.data.rooms[0].status).toBe('available');

    // Succeeds when no active stays exist (even if stale room flags existed)
    const deleteManySpy = vi.spyOn(RoomModel, 'deleteMany').mockResolvedValueOnce({
      acknowledged: true,
      deletedCount: 3,
    });

    const clearRes = await request(app)
      .delete('/api/rooms/layout')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(clearRes.status).toBe(200);
    expect(deleteManySpy).toHaveBeenCalledWith({});
    expect(hotelDoc.totalFloors).toBeUndefined();
    expect(hotelDoc.totalRooms).toBeUndefined();
    expect(clearRes.body.data).toEqual({
      totalFloors: 0,
      totalRooms: 0,
      rooms: [],
    });

    // Subsequent GET /api/rooms/layout returns empty layout (0 floors, 0 rooms)
    roomFindSpy.mockReturnValueOnce({
      sort: vi.fn().mockResolvedValue([]),
    } as unknown as ReturnType<typeof RoomModel.find>);
    const emptyLayoutRes = await request(app)
      .get('/api/rooms/layout')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(emptyLayoutRes.status).toBe(200);
    expect(emptyLayoutRes.body.data).toEqual({
      totalFloors: 0,
      totalRooms: 0,
      rooms: [],
    });
  });

  it('supports staff Web Push subscriptions and RBAC-protected Telegram mobile alert configuration', async () => {
    const hotelDoc = new KnowledgeItemModel({
      category: 'hotel_profile',
      title: 'Hotel Profile',
      content: 'Hotel Signature Inn',
      hotelName: 'Hotel Signature Inn',
      isActive: true,
    });
    vi.spyOn(hotelDoc, 'save').mockResolvedValue(hotelDoc);
    vi.spyOn(KnowledgeItemModel, 'findOne').mockImplementation(
      (() => {
        const queryLike = Promise.resolve(hotelDoc) as unknown as {
          select: ReturnType<typeof vi.fn>;
        };
        queryLike.select = vi.fn().mockResolvedValue(hotelDoc);
        return queryLike;
      }) as unknown as typeof KnowledgeItemModel.findOne
    );

    // Non-admin staff cannot set hotel-wide Telegram Bot Token or department Telegram groups
    const forbiddenBotSave = await request(app)
      .put('/api/notifications/telegram/bot')
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ botToken: '99999999:FAKE_TOKEN_FOR_TEST' });
    expect(forbiddenBotSave.status).toBe(403);

    const forbiddenDeptTg = await request(app)
      .put('/api/notifications/telegram/department')
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({ departmentCode: 'housekeeping', telegramChatId: '-100123456' });
    expect(forbiddenDeptTg.status).toBe(403);

    // Staff can subscribe a browser/phone PushSubscription (embedded on Employee) & read public VAPID config safely
    const empDoc = new EmployeeModel({
      name: 'Housekeeping Staff',
      email: 'hk@signatureinn.com',
      passwordHash: 'hash',
      role: ROLES.DEPARTMENT_STAFF,
      department: DEPARTMENTS.HOUSEKEEPING,
      telegramChatId: '',
      pushSubscriptions: [
        {
          endpoint: 'https://fcm.googleapis.com/fcm/send/sample-device-endpoint',
          keys: { p256dh: 'sample-p256dh-key', auth: 'sample-auth-key' },
          isActive: true,
        },
      ],
    });
    vi.spyOn(EmployeeModel, 'updateMany').mockResolvedValueOnce({
      acknowledged: true,
      matchedCount: 0,
      modifiedCount: 0,
      upsertedCount: 0,
      upsertedId: null,
    });
    vi.spyOn(EmployeeModel, 'findByIdAndUpdate').mockResolvedValueOnce(empDoc);
    vi.spyOn(EmployeeModel, 'findById').mockReturnValueOnce({
      select: vi.fn().mockResolvedValue(empDoc),
    } as unknown as ReturnType<typeof EmployeeModel.findById>);

    const subRes = await request(app)
      .post('/api/notifications/push/subscribe')
      .set('Authorization', `Bearer ${housekeepingToken}`)
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/sample-device-endpoint',
        keys: { p256dh: 'sample-p256dh-key', auth: 'sample-auth-key' },
      });
    expect(subRes.status).toBe(201);

    const hkConfigRes = await request(app)
      .get('/api/notifications/config')
      .set('Authorization', `Bearer ${housekeepingToken}`);
    expect(hkConfigRes.status, JSON.stringify(hkConfigRes.body)).toBe(200);
    expect(hkConfigRes.body.data.myPushDeviceCount).toBe(1);
    expect(typeof hkConfigRes.body.data.vapidPublicKey).toBe('string');
    expect(hkConfigRes.body.data.vapidPublicKey.length).toBeGreaterThan(20);
    expect(hkConfigRes.body.data.telegramBotTokenMasked).toBeUndefined();

    // Admin can configure Telegram Bot Token without exposing the raw token back
    const adminBotRes = await request(app)
      .put('/api/notifications/telegram/bot')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ botToken: '7412345678:AAFakeTokenSecret1234' });
    expect(adminBotRes.status).toBe(200);
    expect(adminBotRes.body.data.telegramBotConfigured).toBe(true);
    expect(adminBotRes.body.data.telegramBotTokenMasked).toBe('••••••1234');
    expect(JSON.stringify(adminBotRes.body)).not.toContain('7412345678:AAFakeTokenSecret1234');

    // Admin can link a department Telegram group Chat ID
    const hkDept = new DepartmentModel({
      code: 'housekeeping',
      name: 'Housekeeping',
      telegramChatId: '-10099887766',
      isActive: true,
    });
    vi.spyOn(DepartmentModel, 'findOneAndUpdate').mockResolvedValueOnce(hkDept);
    const deptTgRes = await request(app)
      .put('/api/notifications/telegram/department')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ departmentCode: 'housekeeping', telegramChatId: '-10099887766' });
    expect(deptTgRes.status).toBe(200);
    expect(deptTgRes.body.data.telegramChatId).toBe('-10099887766');
  });

  it('supports stay extension, one-click room transfer, room maintenance lock, and request ETA notes', async () => {
    const initialCheckout = new Date(Date.now() + 2 * 86400000);
    const stayDoc = new GuestSessionModel({
      roomNumber: '101',
      status: 'active',
      expectedCheckOutAt: initialCheckout,
      guests: [
        {
          firstName: 'John',
          lastName: 'Winston',
          isPrimary: true,
          qrToken: 'qr-room-101',
          preferredLanguage: 'en',
          isActive: true,
        },
      ],
    });
    vi.spyOn(stayDoc, 'save').mockResolvedValue(stayDoc);
    vi.spyOn(GuestSessionModel, 'findById').mockResolvedValue(stayDoc);
    vi.spyOn(QRCodeModel, 'updateMany').mockResolvedValue({
      acknowledged: true,
      modifiedCount: 1,
      matchedCount: 1,
      upsertedCount: 0,
      upsertedId: null,
    });

    // 1. Extend stay by 2 nights
    const extendRes = await request(app)
      .patch(`/api/guest-sessions/${stayDoc._id}/extend`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ additionalNights: 2 });
    expect(extendRes.status).toBe(200);
    expect(new Date(extendRes.body.data.stay.expectedCheckOutAt).getTime()).toBeGreaterThan(
      initialCheckout.getTime() + 86400000
    );

    // 2. Maintenance toggle blocks actively occupied room 101, succeeds for unoccupied room 202
    const room101Doc = new RoomModel({
      roomNumber: '101',
      floor: 1,
      roomType: 'deluxe',
      status: 'occupied',
      isActive: true,
    });
    const room202Doc = new RoomModel({
      roomNumber: '202',
      floor: 2,
      roomType: 'suite',
      status: 'available',
      isActive: true,
    });
    vi.spyOn(RoomModel, 'findById').mockResolvedValueOnce(room101Doc);
    vi.spyOn(GuestSessionModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockResolvedValue([{ roomNumber: '101' }]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);

    const lockedMaintRes = await request(app)
      .patch(`/api/rooms/${room101Doc._id}`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ status: 'maintenance' });
    expect(lockedMaintRes.status).toBe(400);
    expect(lockedMaintRes.body.code).toBe('OCCUPIED_ROOM_STATUS_LOCKED');

    vi.spyOn(RoomModel, 'findById').mockResolvedValueOnce(room202Doc);
    vi.spyOn(GuestSessionModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockResolvedValue([{ roomNumber: '101' }]),
    } as unknown as ReturnType<typeof GuestSessionModel.find>);
    const maintRoomUpdated = new RoomModel({
      _id: room202Doc._id,
      roomNumber: '202',
      floor: 2,
      roomType: 'suite',
      status: 'maintenance',
      isActive: true,
    });
    vi.spyOn(RoomModel, 'findByIdAndUpdate').mockResolvedValueOnce(maintRoomUpdated);

    const maintOkRes = await request(app)
      .patch(`/api/rooms/${room202Doc._id}`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ status: 'maintenance' });
    expect(maintOkRes.status).toBe(200);
    expect(maintOkRes.body.data.status).toBe('maintenance');

    // 3. Transfer stay to available room 205 -> switches QR, preserves stayId + chat, updates requests
    const room205Doc = new RoomModel({
      roomNumber: '205',
      floor: 2,
      roomType: 'suite',
      status: 'available',
      isActive: true,
    });
    const room205Qr = new QRCodeModel({
      qrToken: 'permanent-room-205-qr',
      roomNumber: '205',
      guestChatUrl: 'http://localhost:5173/chat/permanent-room-205-qr',
      status: 'inactive',
    });
    vi.spyOn(room205Qr, 'save').mockResolvedValue(room205Qr);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValueOnce(room205Doc);
    vi.spyOn(GuestSessionModel, 'findOne').mockResolvedValueOnce(null);
    vi.spyOn(RoomModel, 'findOneAndUpdate').mockResolvedValue(room205Doc);
    vi.spyOn(QRCodeModel, 'findOne').mockResolvedValueOnce(room205Qr);
    const reqUpdateSpy = vi.spyOn(ServiceRequestModel, 'updateMany').mockResolvedValueOnce({
      acknowledged: true,
      modifiedCount: 1,
      matchedCount: 1,
      upsertedCount: 0,
      upsertedId: null,
    });
    vi.spyOn(ChatMessageModel, 'create').mockImplementationOnce((async (doc: unknown) => {
      return new ChatMessageModel(doc as Record<string, unknown>);
    }) as unknown as typeof ChatMessageModel.create);

    const transferRes = await request(app)
      .post(`/api/guest-sessions/${stayDoc._id}/transfer-room`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ targetRoomNumber: '205' });

    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.previousRoomNumber).toBe('101');
    expect(transferRes.body.data.targetRoomNumber).toBe('205');
    expect(transferRes.body.data.stay.roomNumber).toBe('205');
    expect(transferRes.body.data.stay.guests[0].qrToken).toBe('permanent-room-205-qr');
    expect(room205Qr.status).toBe('active');
    expect(reqUpdateSpy).toHaveBeenCalledOnce();

    // 4. Department staff can start a request with ETA minutes and an optional staff note
    const ticketDoc = new ServiceRequestModel({
      stayId: stayDoc._id,
      roomNumber: '205',
      guestName: 'John Winston',
      department: DEPARTMENTS.RESTAURANT,
      summaryText: 'Order generated: Chicken Soup for Room No: 205 / John Winston',
      originalGuestText: 'Chicken soup please',
      status: REQUEST_STATUS.PENDING,
    });
    vi.spyOn(ticketDoc, 'save').mockResolvedValue(ticketDoc);
    vi.spyOn(ServiceRequestModel, 'findById').mockResolvedValueOnce(ticketDoc);
    const chatCreateSpy = vi
      .spyOn(ChatMessageModel, 'create')
      .mockImplementationOnce((async (doc: unknown) => {
        return new ChatMessageModel(doc as Record<string, unknown>);
      }) as unknown as typeof ChatMessageModel.create);

    const etaStartRes = await request(app)
      .patch(`/api/requests/${ticketDoc._id}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({
        status: REQUEST_STATUS.IN_PROGRESS,
        etaMinutes: 15,
        staffNote: 'Chef is preparing fresh soup now',
      });

    expect(etaStartRes.status).toBe(200);
    expect(etaStartRes.body.data.status).toBe(REQUEST_STATUS.IN_PROGRESS);
    expect(etaStartRes.body.data.etaMinutes).toBe(15);
    expect(etaStartRes.body.data.staffNote).toBe('Chef is preparing fresh soup now');
    expect(etaStartRes.body.data.startedAt).toBeDefined();
    expect(chatCreateSpy).toHaveBeenCalledOnce();
  });
});
