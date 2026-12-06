import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { DEPARTMENTS, ROLES } from '../../src/constants';
import { ChatMessageModel } from '../../src/modules/chat/chat.model';
import { DepartmentModel } from '../../src/modules/departments/departments.model';
import { EmployeeModel, hashStaffPassword } from '../../src/modules/employees/employees.model';
import { GuestSessionModel } from '../../src/modules/guest-sessions/guestsessions.model';
import { KnowledgeItemModel } from '../../src/modules/knowledge-base/knowledgebase.model';
import { QRCodeModel } from '../../src/modules/qr-codes/qrcodes.model';
import { ServiceRequestModel } from '../../src/modules/requests/requests.model';
import { RoomModel } from '../../src/modules/rooms/rooms.model';

describe('Phase 2 Mongoose Schema Validation', () => {
  it('enforces department requirement for department_staff and hashes passwords', async () => {
    const passwordHash = await hashStaffPassword('Secret@123');

    const invalidStaff = new EmployeeModel({
      name: 'No Dept Staff',
      email: 'nodept@signatureinn.com',
      passwordHash,
      role: ROLES.DEPARTMENT_STAFF,
    });
    expect(invalidStaff.validateSync()).toBeDefined();

    const validAdmin = new EmployeeModel({
      name: 'Hotel Admin',
      email: 'admin@signatureinn.com',
      passwordHash,
      role: ROLES.ADMIN,
    });
    expect(validAdmin.validateSync()).toBeUndefined();
    expect(await validAdmin.comparePassword('Secret@123')).toBe(true);
    expect(await validAdmin.comparePassword('WrongPass')).toBe(false);
  });

  it('validates multi-guest stay sessions and requires at least one guest', () => {
    const emptyStay = new GuestSessionModel({
      roomNumber: '101',
      expectedCheckOutAt: new Date(Date.now() + 86400000),
      guests: [],
    });
    expect(emptyStay.validateSync()).toBeDefined();

    const validStay = new GuestSessionModel({
      roomNumber: '101',
      expectedCheckOutAt: new Date(Date.now() + 86400000),
      guests: [
        {
          firstName: 'John',
          lastName: 'Winston',
          isPrimary: true,
          qrToken: 'token-john-101',
          preferredLanguage: 'en',
          isActive: true,
        },
        {
          firstName: 'Mary',
          lastName: 'Winston',
          isPrimary: false,
          qrToken: 'token-mary-101',
          preferredLanguage: 'fr',
          isActive: true,
        },
      ],
    });
    expect(validStay.validateSync()).toBeUndefined();
    expect(validStay.guests).toHaveLength(2);
  });

  it('validates ServiceRequest, KnowledgeItem, QRCode, ChatMessage, Department, and Room models', () => {
    const stayId = new mongoose.Types.ObjectId();
    const memberId = new mongoose.Types.ObjectId();

    const reqDoc = new ServiceRequestModel({
      stayId,
      guestMemberId: memberId,
      roomNumber: '101',
      guestName: 'Mr. Winston',
      department: DEPARTMENTS.RESTAURANT,
      summaryText: 'Order generated: Chicken Soup for Room No: 101 / Mr. Winston',
      originalGuestText: 'Quisiera una sopa de pollo por favor',
      detectedLanguage: 'es',
    });
    expect(reqDoc.validateSync()).toBeUndefined();
    expect(reqDoc.ticketNumber).toMatch(/^REQ-/);

    const kbDoc = new KnowledgeItemModel({
      category: 'restaurant_menu',
      title: 'Chicken Soup',
      content: 'Warm herb chicken soup',
      price: 12,
    });
    expect(kbDoc.validateSync()).toBeUndefined();

    const qrDoc = new QRCodeModel({
      qrToken: 'unique-qr-token-123456',
      stayId,
      guestMemberId: memberId,
      roomNumber: '101',
      guestFirstName: 'John',
      guestLastName: 'Winston',
      guestChatUrl: 'http://localhost:5173/chat/unique-qr-token-123456',
      expiresAt: new Date(Date.now() + 86400000),
    });
    expect(qrDoc.validateSync()).toBeUndefined();

    const chatDoc = new ChatMessageModel({
      stayId,
      sender: 'guest',
      text: 'Hello, what time is breakfast?',
      detectedLanguage: 'en',
    });
    expect(chatDoc.validateSync()).toBeUndefined();

    const deptDoc = new DepartmentModel({
      code: DEPARTMENTS.HOUSEKEEPING,
      name: 'Housekeeping',
      description: 'Room cleaning and amenities',
    });
    expect(deptDoc.validateSync()).toBeUndefined();

    const roomDoc = new RoomModel({
      roomNumber: '101',
      floor: 1,
      roomType: 'deluxe',
    });
    expect(roomDoc.validateSync()).toBeUndefined();
  });
});
