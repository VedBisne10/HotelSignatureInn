import React, { useCallback, useEffect, useState } from 'react';
import {
  Building,
  CheckCircle2,
  DoorClosed,
  Layers,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { DepartmentBadge } from '../../components/common/StatusBadge';
import { RoomQrDirectoryModal } from '../../components/notifications/RoomQrDirectoryModal';
import { useDepartments } from '../../hooks/useDepartments';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  RoomLayoutConfig,
  RoomRecord,
  StaffUser,
} from '../../types';
import { StaffNotificationConfigResponse } from '../../utils/pushNotifications';

interface DraftRoomSlot {
  key: string;
  roomNumber: string;
  floor: number;
  roomType: 'standard' | 'deluxe' | 'suite' | 'executive';
  status: 'available' | 'occupied' | 'maintenance';
}

const makeRoomNumberForFloor = (
  floorNum: number,
  indexOnFloor: number,
  series: '1000' | '100'
): string => {
  const multiplier = series === '1000' ? 1000 : 100;
  return String(floorNum * multiplier + indexOnFloor);
};

export const StaffAndRoomsTab: React.FC = () => {
  const { departments, reloadDepartments } = useDepartments();

  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Dynamic Department form
  const [deptName, setDeptName] = useState('');
  const [deptDescription, setDeptDescription] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  // Staff creation form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'reception' | 'department_staff'>(
    'department_staff'
  );
  const [department, setDepartment] = useState<DepartmentCode>('housekeeping');

  // Hotel Floors & Rooms Layout Configuration
  const [totalFloors, setTotalFloors] = useState(0);
  const [totalRoomsInput, setTotalRoomsInput] = useState(0);
  const [numberingSeries, setNumberingSeries] = useState<'1000' | '100'>('1000');
  const [draftRooms, setDraftRooms] = useState<DraftRoomSlot[]>([]);
  const [savingLayout, setSavingLayout] = useState(false);
  const [clearingLayout, setClearingLayout] = useState(false);
  const [roomQrModalTarget, setRoomQrModalTarget] = useState<{
    open: boolean;
    roomNumber: string | null;
  }>({ open: false, roomNumber: null });

  // Admin Mobile & Telegram Alert Configuration
  const [telegramBotTokenInput, setTelegramBotTokenInput] = useState('');
  const [telegramBotConfigured, setTelegramBotConfigured] = useState(false);
  const [telegramBotMasked, setTelegramBotMasked] = useState<string | null>(null);
  const [deptTelegramIds, setDeptTelegramIds] = useState<Record<string, string>>({});
  const [discoveredChats, setDiscoveredChats] = useState<
    Array<{ chatId: string; label: string; type: string; lastText?: string }>
  >([]);
  const [hasScannedChats, setHasScannedChats] = useState(false);
  const [savingBot, setSavingBot] = useState(false);
  const [discoveringChats, setDiscoveringChats] = useState(false);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const toDraftSlots = (list: RoomRecord[]): DraftRoomSlot[] =>
    list.map((r, idx) => ({
      key: r._id || `${r.floor}-${r.roomNumber}-${idx}`,
      roomNumber: r.roomNumber,
      floor: r.floor,
      roomType: r.roomType,
      status: r.status,
    }));

  const loadData = useCallback(async () => {
    try {
      const [staffRes, layoutRes, notifRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<StaffUser[]>>('/employees?includeInactive=true'),
        staffApi.get<ApiSuccessResponse<RoomLayoutConfig>>('/rooms/layout'),
        staffApi.get<ApiSuccessResponse<StaffNotificationConfigResponse>>(
          '/notifications/config'
        ),
      ]);
      setStaffList(staffRes.data.data);
      const layout = layoutRes.data.data;
      const loadedRooms = toDraftSlots(layout.rooms);
      setDraftRooms(loadedRooms);
      setTotalFloors(layout.totalFloors || 0);
      setTotalRoomsInput(layout.totalRooms || loadedRooms.length || 0);

      const notif = notifRes.data.data;
      setTelegramBotConfigured(Boolean(notif.telegramBotConfigured));
      setTelegramBotMasked(notif.telegramBotTokenMasked || null);
      if (notif.departmentTargets) {
        const mapped: Record<string, string> = {};
        for (const t of notif.departmentTargets) {
          mapped[t.code] = t.telegramChatId || '';
        }
        setDeptTelegramIds(mapped);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load staff and rooms'));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (departments.length > 0 && !departments.some((d) => d.code === department)) {
      setDepartment(departments[0].code);
    }
  }, [departments, department]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDept(true);
    setError(null);
    try {
      await staffApi.post('/departments', {
        name: deptName.trim(),
        description: deptDescription.trim(),
      });
      setDeptName('');
      setDeptDescription('');
      await reloadDepartments();
      flashSuccess('Department created! The AI Concierge can now route guest requests directly to it.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create department'));
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async (code: string, label: string) => {
    if (!window.confirm(`Delete the "${label}" department from AI routing?`)) return;
    setError(null);
    try {
      await staffApi.delete(`/departments/${encodeURIComponent(code)}`);
      await reloadDepartments();
      flashSuccess(`Removed "${label}" department.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete department'));
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await staffApi.post('/employees', {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        department:
          role === 'department_staff'
            ? department
            : role === 'reception'
              ? 'reception'
              : undefined,
      });
      setName('');
      setEmail('');
      setPassword('');
      await loadData();
      flashSuccess('Staff account created.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create staff member'));
    }
  };

  const handleToggleStaffActive = async (staff: StaffUser) => {
    setError(null);
    try {
      await staffApi.patch(`/employees/${staff.id}`, {
        isActive: !staff.isActive,
      });
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update staff status'));
    }
  };

  const handleGenerateFloorRoomFields = () => {
    setError(null);
    if (!totalFloors || totalFloors < 1 || !totalRoomsInput || totalRoomsInput < 1) {
      setError('Please enter at least 1 floor and 1 room before generating room fields.');
      return;
    }
    const floorsCount = Math.max(1, Math.min(100, Number(totalFloors) || 1));
    const roomsCount = Math.max(floorsCount, Math.min(2000, Number(totalRoomsInput) || floorsCount));
    setTotalFloors(floorsCount);
    setTotalRoomsInput(roomsCount);

    // Keep any actively occupied rooms intact on their floors so live stays are preserved
    const occupiedExisting = draftRooms.filter((r) => r.status === 'occupied');
    const usedNumbers = new Set(occupiedExisting.map((r) => r.roomNumber.trim().toLowerCase()));

    const basePerFloor = Math.floor(roomsCount / floorsCount);
    const remainder = roomsCount % floorsCount;
    const generated: DraftRoomSlot[] = [];

    for (let f = 1; f <= floorsCount; f++) {
      const targetForFloor = basePerFloor + (f <= remainder ? 1 : 0);
      const occupiedOnFloor = occupiedExisting.filter((r) => r.floor === f);
      generated.push(...occupiedOnFloor);

      let seq = 1;
      for (let count = occupiedOnFloor.length; count < targetForFloor; count++) {
        let candidate = makeRoomNumberForFloor(f, seq, numberingSeries);
        while (usedNumbers.has(candidate.toLowerCase())) {
          seq++;
          candidate = makeRoomNumberForFloor(f, seq, numberingSeries);
        }
        usedNumbers.add(candidate.toLowerCase());
        seq++;

        const existingMatch = draftRooms.find(
          (r) => r.roomNumber.trim().toLowerCase() === candidate.toLowerCase()
        );

        generated.push({
          key: `gen-${f}-${candidate}-${Math.random().toString(36).slice(2, 7)}`,
          roomNumber: candidate,
          floor: f,
          roomType: existingMatch?.roomType || 'deluxe',
          status: 'available',
        });
      }
    }

    // Also retain any occupied room sitting on a floor > floorsCount so no active guest is orphaned
    const extraOccupied = occupiedExisting.filter((r) => r.floor > floorsCount || r.floor < 1);
    generated.push(...extraOccupied);

    setDraftRooms(generated);
    setTotalRoomsInput(generated.length);
  };

  const handleAddRoomOnFloor = (floorNumber: number) => {
    const usedNumbers = new Set(draftRooms.map((r) => r.roomNumber.trim().toLowerCase()));
    let seq = draftRooms.filter((r) => r.floor === floorNumber).length + 1;
    let candidate = makeRoomNumberForFloor(floorNumber, seq, numberingSeries);
    while (usedNumbers.has(candidate.toLowerCase())) {
      seq++;
      candidate = makeRoomNumberForFloor(floorNumber, seq, numberingSeries);
    }

    const updated = [
      ...draftRooms,
      {
        key: `add-${floorNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomNumber: candidate,
        floor: floorNumber,
        roomType: 'deluxe' as const,
        status: 'available' as const,
      },
    ];
    setDraftRooms(updated);
    setTotalRoomsInput(updated.length);
  };

  const handleRoomSlotChange = (
    key: string,
    patch: Partial<Pick<DraftRoomSlot, 'roomNumber' | 'roomType'>>
  ) => {
    setDraftRooms((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const handleRemoveRoomSlot = (key: string) => {
    setDraftRooms((prev) => {
      const next = prev.filter((r) => r.key !== key);
      setTotalRoomsInput(next.length);
      return next;
    });
  };

  const handleSaveRoomLayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (draftRooms.length === 0) {
      setError('Please generate or add at least one room before saving.');
      return;
    }

    const emptyRoom = draftRooms.find((r) => !r.roomNumber.trim());
    if (emptyRoom) {
      setError(`Every room slot on Floor ${emptyRoom.floor} must have a room number.`);
      return;
    }

    setSavingLayout(true);
    try {
      const res = await staffApi.put<ApiSuccessResponse<RoomLayoutConfig>>('/rooms/layout', {
        totalFloors: Math.max(1, Number(totalFloors) || 1),
        totalRooms: draftRooms.length,
        rooms: draftRooms.map((r) => ({
          roomNumber: r.roomNumber.trim(),
          floor: r.floor,
          roomType: r.roomType,
          capacity: 2,
        })),
      });
      const saved = res.data.data;
      setDraftRooms(toDraftSlots(saved.rooms));
      setTotalFloors(saved.totalFloors);
      setTotalRoomsInput(saved.rooms.length);
      flashSuccess(
        `Saved ${saved.totalFloors} floor(s) and ${saved.rooms.length} room(s). Permanent QR codes are ready for every room!`
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save hotel floors and rooms'));
    } finally {
      setSavingLayout(false);
    }
  };

  const handleClearRoomLayout = async () => {
    if (
      !window.confirm(
        'Clear all hotel floors and rooms from this page and the database? Active checked-in rooms must be checked out first.'
      )
    ) {
      return;
    }

    setError(null);
    setClearingLayout(true);
    try {
      await staffApi.delete<ApiSuccessResponse<RoomLayoutConfig>>('/rooms/layout');
      setDraftRooms([]);
      setTotalFloors(0);
      setTotalRoomsInput(0);
      flashSuccess('Cleared all hotel floors and rooms from the page and database.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to clear hotel floors and rooms'));
    } finally {
      setClearingLayout(false);
    }
  };

  const handleSaveTelegramBot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBot(true);
    setError(null);
    try {
      const res = await staffApi.put<
        ApiSuccessResponse<{ telegramBotConfigured: boolean; telegramBotTokenMasked: string | null }>
      >('/notifications/telegram/bot', { botToken: telegramBotTokenInput.trim() });
      setTelegramBotConfigured(res.data.data.telegramBotConfigured);
      setTelegramBotMasked(res.data.data.telegramBotTokenMasked);
      setTelegramBotTokenInput('');
      flashSuccess(
        res.data.data.telegramBotConfigured
          ? 'Telegram Bot Token saved securely! Now send /start to your bot and click Find Recent Telegram Chats.'
          : 'Telegram Bot Token cleared.'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save Telegram Bot Token'));
    } finally {
      setSavingBot(false);
    }
  };

  const handleDiscoverTelegramChats = async () => {
    setDiscoveringChats(true);
    setError(null);
    try {
      const res = await staffApi.get<
        ApiSuccessResponse<Array<{ chatId: string; label: string; type: string; lastText?: string }>>
      >('/notifications/telegram/discover-chats');
      setDiscoveredChats(res.data.data);
      setHasScannedChats(true);
      if (res.data.data.length === 0) {
        flashSuccess(
          'No chats found yet. Open @SignatureRequestBot on Telegram, tap Start (/start), or type /start@SignatureRequestBot in a group, then scan again.'
        );
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to discover Telegram chats'));
    } finally {
      setDiscoveringChats(false);
    }
  };

  const handleSaveDeptTelegram = async (code: string, explicitChatId?: string) => {
    setError(null);
    const chatId = (explicitChatId ?? deptTelegramIds[code] ?? '').trim();
    try {
      await staffApi.put('/notifications/telegram/department', {
        departmentCode: code,
        telegramChatId: chatId,
      });
      flashSuccess(`Saved Telegram Chat ID for ${code.toUpperCase()}.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save department Telegram Chat ID'));
    }
  };

  const handleTestDeptTelegram = async (code: string) => {
    setError(null);
    try {
      await staffApi.post('/notifications/telegram/test', {
        chatId: (deptTelegramIds[code] || '').trim(),
      });
      flashSuccess(`Test Telegram message sent to ${code.toUpperCase()}!`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to send test Telegram alert'));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* 1. Dynamic Hotel Departments (AI Intent Routing Targets) */}
      <div className="card-surface p-6 space-y-4 border-t-4 border-t-[#C89B3C]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Building className="h-5 w-5 text-[#C89B3C]" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                Hotel Departments — Dynamic AI Routing ({departments.length})
              </h3>
              <p className="text-xs text-neutral-600">
                The AI Concierge automatically understands guest intent and routes requests to any
                active department below.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleCreateDepartment(e)}
          className="grid gap-3 sm:grid-cols-12 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-[#111111] mb-1">
              New Department Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              placeholder="e.g. Spa & Wellness, Valet, Laundry"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Optional Note for AI (Leave blank to let AI infer by name)
            </label>
            <input
              type="text"
              placeholder="Optional short note if needed..."
              value={deptDescription}
              onChange={(e) => setDeptDescription(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-3">
            <button type="submit" disabled={savingDept} className="btn-gold w-full !py-2.5 !text-xs">
              <Plus className="h-4 w-4" />
              {savingDept ? 'Adding...' : 'Add Department'}
            </button>
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-2">
          {departments.map((dept) => (
            <div
              key={dept.code}
              className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-3.5 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#111111] truncate">{dept.label}</span>
                  <span className="rounded bg-[#111111] px-2 py-0.5 text-[10px] font-mono font-bold text-[#F5D061]">
                    {dept.code}
                  </span>
                </div>
                {dept.description && (
                  <p className="text-[11px] text-neutral-600 truncate mt-0.5">{dept.description}</p>
                )}
              </div>

              {dept.code === 'reception' ? (
                <span className="shrink-0 rounded-full border border-[#DFC484] bg-[#FBF5E6] px-2 py-0.5 text-[10px] font-bold text-[#9A7018]">
                  Fallback Desk
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDeleteDepartment(dept.code, dept.label)}
                  className="btn-danger !p-1.5 shrink-0"
                  aria-label={`Delete ${dept.label}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Staff Accounts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleCreateStaff(e)}
          className="lg:col-span-5 card-surface p-6 space-y-3.5 h-fit border-t-4 border-t-[#C89B3C]"
        >
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <UserPlus className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">Add Staff Account</h3>
          </div>

          <input
            type="text"
            required
            placeholder="Full Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
          />
          <input
            type="email"
            required
            placeholder="Email Address *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (min 8 chars) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as 'admin' | 'reception' | 'department_staff')
              }
              className="input-field"
            >
              <option value="department_staff">Department Staff</option>
              <option value="reception">Reception</option>
              <option value="admin">Admin</option>
            </select>

            {role === 'department_staff' && (
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input-field"
              >
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button type="submit" className="btn-gold w-full py-3">
            Add Staff Member
          </button>
        </form>

        <div className="lg:col-span-7 card-surface p-6 space-y-3 border-t-4 border-t-[#111111]">
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <Users className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Staff Accounts ({staffList.length})
            </h3>
          </div>

          <div className="space-y-2.5">
            {staffList.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#111111]">{s.name}</span>
                    <span className="rounded bg-[#111111] px-2 py-0.5 text-[10px] font-bold uppercase text-[#F5D061]">
                      {s.role.replace('_', ' ')}
                    </span>
                    {s.department && <DepartmentBadge department={s.department} />}
                  </div>
                  <div className="text-xs text-neutral-600 mt-0.5">{s.email}</div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleStaffActive(s)}
                  className={
                    s.isActive !== false
                      ? 'btn-outline !py-1.5 !px-3 !text-xs'
                      : 'btn-danger !py-1.5 !px-3 !text-xs'
                  }
                >
                  {s.isActive !== false ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Hotel Floors & Rooms Configuration */}
      <form
        onSubmit={(e) => void handleSaveRoomLayout(e)}
        className="card-surface p-6 space-y-5 border-t-4 border-t-[#C89B3C]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <DoorClosed className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                Hotel Floors & Rooms Setup
              </h3>
              <p className="text-xs text-neutral-600">
                Set total floors, total rooms, and room numbers per floor (e.g. 1001, 1002, 1003).
                Every saved room gets a permanent QR stand that activates automatically on check-in.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRoomQrModalTarget({ open: true, roomNumber: null })}
              disabled={draftRooms.length === 0 || savingLayout || clearingLayout}
              className="btn-black !py-2.5 !px-4 !text-xs"
            >
              <QrCode className="h-4 w-4 text-[#C89B3C]" />
              View / Print Room QRs
            </button>

            <button
              type="button"
              onClick={() => void handleClearRoomLayout()}
              disabled={clearingLayout || savingLayout}
              className="btn-danger !py-2.5 !px-4 !text-xs"
            >
              <Trash2 className="h-4 w-4" />
              {clearingLayout ? 'Clearing...' : 'Clear All'}
            </button>

            <button
              type="submit"
              disabled={savingLayout || clearingLayout}
              className="btn-gold !py-2.5 !px-5 !text-xs"
            >
              <Save className="h-4 w-4" />
              {savingLayout ? 'Saving Layout...' : 'Save All Floors & Rooms'}
            </button>
          </div>
        </div>

        {/* Hotel Summary Fields: Number of Floors & Total Number of Rooms */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[#DFC484] bg-[#FBF5E6]/70 p-4 items-end">
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Number of Floors in Hotel *
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              required
              placeholder="e.g. 3"
              value={totalFloors > 0 ? totalFloors : ''}
              onChange={(e) =>
                setTotalFloors(e.target.value === '' ? 0 : Math.max(1, Number(e.target.value) || 0))
              }
              className="input-field !bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Total Number of Rooms in Hotel *
            </label>
            <input
              type="number"
              min={1}
              max={2000}
              required
              placeholder="e.g. 12"
              value={totalRoomsInput > 0 ? totalRoomsInput : ''}
              onChange={(e) =>
                setTotalRoomsInput(
                  e.target.value === '' ? 0 : Math.max(1, Number(e.target.value) || 0)
                )
              }
              className="input-field !bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Room Numbering Pattern
            </label>
            <select
              value={numberingSeries}
              onChange={(e) => setNumberingSeries(e.target.value as '1000' | '100')}
              className="input-field !bg-white"
            >
              <option value="1000">1001, 1002, 1003... (1000-series)</option>
              <option value="100">101, 102, 103... (100-series)</option>
              <option value="10">1, 2, 3... (10-series)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateFloorRoomFields}
            className="btn-black w-full !py-2.5 !text-xs"
          >
            <Sparkles className="h-4 w-4 text-[#C89B3C]" />
            Generate Room Fields
          </button>
        </div>

        {/* Per-Floor Editable Room Fields */}
        <div className="space-y-4">
          {totalFloors === 0 && draftRooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DFC484] bg-[#F9F6F0] px-4 py-8 text-center text-xs text-neutral-600">
              No floors or rooms configured yet. Enter the number of floors and total rooms above
              and click <strong>Generate Room Fields</strong> to set up the hotel layout.
            </div>
          ) : (
            Array.from(
              {
                length: Math.max(
                  totalFloors,
                  draftRooms.reduce((m, r) => Math.max(m, r.floor), 0)
                ),
              },
              (_, i) => i + 1
            ).map((floorNum) => {
              const floorRooms = draftRooms.filter((r) => r.floor === floorNum);
              return (
                <div
                  key={floorNum}
                  className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DACB] pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-2.5 py-1 text-xs font-bold text-[#F5D061]">
                        <Layers className="h-3.5 w-3.5 text-[#C89B3C]" />
                        Floor {floorNum}
                      </span>
                      <span className="text-xs font-semibold text-neutral-700">
                        {floorRooms.length} {floorRooms.length === 1 ? 'room' : 'rooms'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddRoomOnFloor(floorNum)}
                      className="btn-outline !py-1 !px-3 !text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Room to Floor {floorNum}
                    </button>
                  </div>

                  {floorRooms.length === 0 ? (
                    <p className="text-xs text-neutral-600 py-2">
                      No room fields on Floor {floorNum} yet. Click{' '}
                      <strong>Add Room to Floor {floorNum}</strong> or use{' '}
                      <strong>Generate Room Fields</strong> above.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {floorRooms.map((room, idx) => (
                        <div
                          key={room.key}
                          className="rounded-xl border border-[#DFC484] bg-white p-2.5 space-y-2 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-bold text-neutral-500">
                              Room #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  room.status === 'occupied'
                                    ? 'bg-[#111111] text-[#F5D061]'
                                    : room.status === 'maintenance'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-900'
                                }`}
                              >
                                {room.status}
                              </span>
                              {!room.key.startsWith('gen-') &&
                                !room.key.startsWith('add-') &&
                                room.roomNumber.trim() && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRoomQrModalTarget({
                                        open: true,
                                        roomNumber: room.roomNumber.trim(),
                                      })
                                    }
                                    title={`View permanent QR code for Room ${room.roomNumber}`}
                                    className="rounded p-0.5 text-[#9A7018] hover:bg-[#FBF5E6]"
                                  >
                                    <QrCode className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              {room.status !== 'occupied' && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRoomSlot(room.key)}
                                  title="Remove room field"
                                  className="rounded p-0.5 text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              required
                              disabled={room.status === 'occupied'}
                              placeholder="e.g. 1001"
                              value={room.roomNumber}
                              onChange={(e) =>
                                handleRoomSlotChange(room.key, { roomNumber: e.target.value })
                              }
                              className="input-field !py-1.5 !px-2.5 !text-xs font-bold disabled:opacity-60"
                            />
                            <select
                              value={room.roomType}
                              onChange={(e) =>
                                handleRoomSlotChange(room.key, {
                                  roomType: e.target.value as
                                    | 'standard'
                                    | 'deluxe'
                                    | 'suite'
                                    | 'executive',
                                })
                              }
                              className="input-field !py-1.5 !px-2 !text-xs"
                            >
                              <option value="standard">Standard</option>
                              <option value="deluxe">Deluxe</option>
                              <option value="executive">Executive</option>
                              <option value="suite">Suite</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </form>

      {/* 4. Mobile & Telegram Department Alert Setup */}
      <div className="card-surface p-6 space-y-5 border-t-4 border-t-[#111111]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                Mobile & Telegram Alert Setup
              </h3>
              <p className="text-xs text-neutral-600">
                Notify staff on their phones immediately via Telegram (works on local Wi-Fi too)
                and PWA Lock-Screen Push.
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${telegramBotConfigured
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-amber-100 text-amber-900'
              }`}
          >
            {telegramBotConfigured
              ? `Telegram Bot Connected (${telegramBotMasked || 'Active'})`
              : 'Telegram Bot Not Connected'}
          </span>
        </div>

        {/* Step 1: Save Telegram Bot Token */}
        <form
          onSubmit={(e) => void handleSaveTelegramBot(e)}
          className="rounded-2xl border border-[#DFC484] bg-[#FBF5E6]/70 p-4 space-y-3"
        >
          <div className="text-xs font-bold text-[#111111]">
            Step 1: Paste Bot Token from Telegram @BotFather
          </div>
          {/* <p className="text-xs text-neutral-600 leading-relaxed">
            In Telegram, message <strong>@BotFather</strong> → <code>/newbot</code> → copy the bot
            token and save it below. Then send <code>/start</code> to your bot (or add it to each
            department’s Telegram group).
          </p> */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={telegramBotTokenInput}
              onChange={(e) => setTelegramBotTokenInput(e.target.value)}
              placeholder={
                telegramBotConfigured
                  ? 'Enter new Bot Token to replace current one...'
                  : 'e.g. 7412345678:AAH...'
              }
              className="input-field !bg-white flex-1 min-w-[240px]"
            />
            <button type="submit" disabled={savingBot} className="btn-gold !py-2.5 !px-5 !text-xs">
              {savingBot ? 'Saving...' : 'Save Bot Token'}
            </button>
            {telegramBotConfigured && (
              <button
                type="button"
                disabled={discoveringChats}
                onClick={() => void handleDiscoverTelegramChats()}
                className="btn-outline !text-xs !text-[#9A7018]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {discoveringChats ? 'Scanning...' : 'Find Recent Telegram Chats'}
              </button>
            )}
          </div>

          {discoveredChats.length > 0 ? (
            <div className="rounded-xl border border-[#E2DACB] bg-white p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7018]">
                Discovered Chats (tap a department to assign automatically):
              </div>
              <div className="space-y-2">
                {discoveredChats.map((c) => (
                  <div
                    key={c.chatId}
                    className="rounded-lg border border-[#DFC484] bg-[#F9F6F0] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#111111]"
                  >
                    <div>
                      <strong>{c.label}</strong> ({c.type}):{' '}
                      <code className="font-mono font-bold text-[#9A7018]">{c.chatId}</code>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Assign ${c.label} to department`}
                        defaultValue=""
                        onChange={(e) => {
                          const code = e.target.value;
                          if (!code) return;
                          setDeptTelegramIds((prev) => ({ ...prev, [code]: c.chatId }));
                          void handleSaveDeptTelegram(code, c.chatId);
                        }}
                        className="input-field !w-auto !py-1 !px-2 !text-xs font-semibold !bg-white"
                      >
                        <option value="">Assign to Department…</option>
                        {departments.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            hasScannedChats && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                <div className="font-bold">No recent chats detected yet for your bot.</div>
                <div>
                  1. Open{' '}
                  <a
                    href="https://t.me/SignatureRequestBot"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline"
                  >
                    t.me/SignatureRequestBot
                  </a>{' '}
                  in Telegram and tap <strong>Start</strong> (sends <code>/start</code>).
                </div>
                <div>
                  2. For a <strong>Group</strong>, add <code>@SignatureRequestBot</code> to the
                  group and send <code>/start@SignatureRequestBot</code> inside that group.
                </div>
                <div>
                  3. Click <strong>Find Recent Telegram Chats</strong> again—your Chat ID will appear
                  here immediately! (Or message <code>@userinfobot</code> on Telegram for your
                  personal numeric ID.)
                </div>
              </div>
            )
          )}
        </form>

        {/* Step 2: Assign Telegram Chat ID per Department */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-[#111111]">
            Step 2: Department Telegram Groups / Staff Chat IDs
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {departments.map((dept) => (
              <div
                key={dept.code}
                className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-[120px]">
                  <div className="text-xs font-bold text-[#111111]">{dept.label}</div>
                  <div className="text-[10px] font-mono text-neutral-500">{dept.code}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[210px]">
                  <input
                    type="text"
                    value={deptTelegramIds[dept.code] ?? ''}
                    onChange={(e) =>
                      setDeptTelegramIds((prev) => ({ ...prev, [dept.code]: e.target.value }))
                    }
                    placeholder="Chat / Group ID"
                    className="input-field !bg-white !py-1.5 !px-2.5 !text-xs flex-1 min-w-[110px]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveDeptTelegram(dept.code)}
                    className="btn-outline !text-xs"
                  >
                    Save
                  </button>
                  {telegramBotConfigured && (deptTelegramIds[dept.code] || '').trim() && (
                    <button
                      type="button"
                      onClick={() => void handleTestDeptTelegram(dept.code)}
                      className="btn-outline !text-xs !text-[#9A7018]"
                    >
                      <Send className="h-3 w-3" />
                      Test
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {roomQrModalTarget.open && (
        <RoomQrDirectoryModal
          canRegenerate
          initialRoomNumber={roomQrModalTarget.roomNumber}
          onClose={() => setRoomQrModalTarget({ open: false, roomNumber: null })}
        />
      )}
    </div>
  );
};
