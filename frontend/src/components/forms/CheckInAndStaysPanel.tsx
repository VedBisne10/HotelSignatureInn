import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  DoorOpen,
  Layers,
  LogOut,
  MessageSquareText,
  Plus,
  QrCode,
  Search,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  GuestStayRecord,
  QRCodeRecord,
  RoomLayoutConfig,
  RoomRecord,
} from '../../types';
import { QrPrintModal } from '../notifications/QrPrintModal';
import { RoomQrDirectoryModal } from '../notifications/RoomQrDirectoryModal';
import { StayTranscriptModal } from '../notifications/StayTranscriptModal';

interface DraftGuest {
  firstName: string;
  lastName: string;
}

type DueStatus = 'overdue' | 'due_today' | 'on_schedule';

const toLocalDayKey = (d: Date): number =>
  d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

const getStayDueStatus = (expectedCheckOutAt: string): DueStatus => {
  const todayKey = toLocalDayKey(new Date());
  const dueKey = toLocalDayKey(new Date(expectedCheckOutAt));
  if (dueKey < todayKey) return 'overdue';
  if (dueKey === todayKey) return 'due_today';
  return 'on_schedule';
};

export const CheckInAndStaysPanel: React.FC<{ refreshTrigger?: number }> = ({
  refreshTrigger = 0,
}) => {
  const [stays, setStays] = useState<GuestStayRecord[]>([]);
  const [activeOccupiedNumbers, setActiveOccupiedNumbers] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<'active' | 'checked_out'>('active');
  const [dueFilter, setDueFilter] = useState<'all' | 'due_today' | 'overdue'>('all');
  const [staySearchQuery, setStaySearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Admin-configured Floor & Room Layout for Theatre-Seat Style Booking
  const [totalFloors, setTotalFloors] = useState(1);
  const [totalRooms, setTotalRooms] = useState(0);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [togglingRoomId, setTogglingRoomId] = useState<string | null>(null);

  // Modal triggered immediately when clicking an available room block
  const [bookingRoom, setBookingRoom] = useState<RoomRecord | null>(null);
  const [nights, setNights] = useState(2);
  const [guests, setGuests] = useState<DraftGuest[]>([{ firstName: '', lastName: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [showAllRoomQrs, setShowAllRoomQrs] = useState(false);

  // Extend Stay & Transfer Room modals
  const [extendingStay, setExtendingStay] = useState<GuestStayRecord | null>(null);
  const [extendNights, setExtendNights] = useState(1);
  const [extendingBusy, setExtendingBusy] = useState(false);

  const [transferStay, setTransferStay] = useState<GuestStayRecord | null>(null);
  const [transferFloor, setTransferFloor] = useState<number>(1);
  const [transferBusy, setTransferBusy] = useState(false);

  const [selectedStayModal, setSelectedStayModal] = useState<{
    stay: GuestStayRecord;
    qrCodes: QRCodeRecord[];
  } | null>(null);
  const [transcriptStay, setTranscriptStay] = useState<{
    stayId: string;
    roomNumber: string;
  } | null>(null);

  const flashSuccess = (msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => setSuccessBanner(null), 6500);
  };

  const loadStaysAndLayout = useCallback(async () => {
    setLoading(true);
    try {
      const [staysRes, activeStaysRes, layoutRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<GuestStayRecord[]>>(
          `/guest-sessions?status=${statusFilter}`
        ),
        statusFilter === 'active'
          ? Promise.resolve(null)
          : staffApi.get<ApiSuccessResponse<GuestStayRecord[]>>('/guest-sessions?status=active'),
        staffApi.get<ApiSuccessResponse<RoomLayoutConfig>>('/rooms/layout'),
      ]);

      const fetchedStays = staysRes.data.data;
      const activeList =
        statusFilter === 'active'
          ? fetchedStays
          : activeStaysRes?.data.data ?? [];

      setStays(fetchedStays);
      setActiveOccupiedNumbers(
        new Set(activeList.map((s) => s.roomNumber.trim().toLowerCase()))
      );

      const layout = layoutRes.data.data;
      setRooms(layout.rooms);
      setTotalFloors(layout.totalFloors || 0);
      setTotalRooms(layout.rooms.length || layout.totalRooms || 0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load rooms and stays'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadStaysAndLayout();
  }, [loadStaysAndLayout, refreshTrigger]);

  // Distinct floor numbers sorted ascending
  const floorNumbers = useMemo(() => {
    const set = new Set<number>();
    for (let f = 1; f <= totalFloors; f++) {
      set.add(f);
    }
    for (const r of rooms) {
      set.add(r.floor);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [totalFloors, rooms]);

  useEffect(() => {
    if (floorNumbers.length > 0 && !floorNumbers.includes(selectedFloor)) {
      setSelectedFloor(floorNumbers[0]);
    }
  }, [floorNumbers, selectedFloor]);

  const isRoomOccupied = useCallback(
    (room: RoomRecord) =>
      room.status === 'occupied' ||
      activeOccupiedNumbers.has(room.roomNumber.trim().toLowerCase()),
    [activeOccupiedNumbers]
  );

  const isRoomMaintenance = useCallback(
    (room: RoomRecord) => !isRoomOccupied(room) && room.status === 'maintenance',
    [isRoomOccupied]
  );

  const roomsOnSelectedFloor = useMemo(
    () => rooms.filter((r) => r.floor === selectedFloor),
    [rooms, selectedFloor]
  );

  const totalAvailableCount = useMemo(
    () => rooms.filter((r) => !isRoomOccupied(r) && !isRoomMaintenance(r)).length,
    [rooms, isRoomOccupied, isRoomMaintenance]
  );

  const totalMaintenanceCount = useMemo(
    () => rooms.filter((r) => isRoomMaintenance(r)).length,
    [rooms, isRoomMaintenance]
  );

  const availableTransferRooms = useMemo(
    () => rooms.filter((r) => !isRoomOccupied(r) && !isRoomMaintenance(r)),
    [rooms, isRoomOccupied, isRoomMaintenance]
  );

  const dueTodayCount = useMemo(
    () =>
      statusFilter === 'active'
        ? stays.filter((s) => getStayDueStatus(s.expectedCheckOutAt) === 'due_today').length
        : 0,
    [stays, statusFilter]
  );

  const overdueCount = useMemo(
    () =>
      statusFilter === 'active'
        ? stays.filter((s) => getStayDueStatus(s.expectedCheckOutAt) === 'overdue').length
        : 0,
    [stays, statusFilter]
  );

  const filteredStays = useMemo(() => {
    const q = staySearchQuery.trim().toLowerCase();
    return stays.filter((stay) => {
      if (statusFilter === 'active' && dueFilter !== 'all') {
        if (getStayDueStatus(stay.expectedCheckOutAt) !== dueFilter) return false;
      }
      if (!q) return true;
      const roomMatch = stay.roomNumber.toLowerCase().includes(q);
      const guestMatch = stay.guests.some((g) =>
        `${g.firstName} ${g.lastName}`.toLowerCase().includes(q)
      );
      return roomMatch || guestMatch;
    });
  }, [stays, statusFilter, dueFilter, staySearchQuery]);

  const handleGuestField = (idx: number, field: keyof DraftGuest, val: string) => {
    setGuests((prev) => prev.map((g, i) => (i === idx ? { ...g, [field]: val } : g)));
  };

  const handleToggleRoomMaintenance = async (room: RoomRecord) => {
    if (isRoomOccupied(room)) return;
    const nextStatus = room.status === 'maintenance' ? 'available' : 'maintenance';
    setTogglingRoomId(room._id);
    setError(null);
    try {
      await staffApi.patch(`/rooms/${room._id}`, { status: nextStatus });
      flashSuccess(
        nextStatus === 'maintenance'
          ? `Room ${room.roomNumber} marked as Under Maintenance.`
          : `Room ${room.roomNumber} is now Available for booking.`
      );
      await loadStaysAndLayout();
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to update Room ${room.roomNumber} status`));
    } finally {
      setTogglingRoomId(null);
    }
  };

  const handleRoomBlockClick = (room: RoomRecord) => {
    if (isRoomOccupied(room)) return;
    if (maintenanceMode) {
      void handleToggleRoomMaintenance(room);
      return;
    }
    if (isRoomMaintenance(room)) return;
    setBookingRoom(room);
    setNights(2);
    setGuests([{ firstName: '', lastName: '' }]);
    setBookingError(null);
  };

  const handleConfirmRoomBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingRoom) return;

    setSubmitting(true);
    setBookingError(null);
    setError(null);
    try {
      const expectedCheckOutAt = new Date(
        Date.now() + Math.max(1, nights) * 24 * 60 * 60 * 1000
      ).toISOString();

      const res = await staffApi.post<
        ApiSuccessResponse<{ stay: GuestStayRecord; qrCodes: QRCodeRecord[] }>
      >('/guest-sessions/check-in', {
        roomNumber: bookingRoom.roomNumber,
        expectedCheckOutAt,
        guests: guests.map((g, idx) => ({
          firstName: g.firstName.trim(),
          lastName: g.lastName.trim(),
          isPrimary: idx === 0,
        })),
      });

      const bookedNumber = bookingRoom.roomNumber;
      const guestSummary = res.data.data.stay.guests
        .map((g) => `${g.firstName} ${g.lastName}`)
        .join(', ');

      setBookingRoom(null);
      setGuests([{ firstName: '', lastName: '' }]);
      flashSuccess(
        `Checked in Room ${bookedNumber} (${guestSummary}). Room ${bookedNumber}'s in-room QR portal is now active!`
      );
      await loadStaysAndLayout();
    } catch (err) {
      setBookingError(extractErrorMessage(err, 'Room booking failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtendStay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendingStay) return;
    setExtendingBusy(true);
    setError(null);
    try {
      await staffApi.patch(`/guest-sessions/${extendingStay._id}/extend`, {
        additionalNights: Math.max(1, extendNights),
      });
      flashSuccess(
        `Extended Room ${extendingStay.roomNumber}'s stay by ${extendNights} night(s).`
      );
      setExtendingStay(null);
      await loadStaysAndLayout();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to extend stay'));
    } finally {
      setExtendingBusy(false);
    }
  };

  const handleTransferToRoom = async (targetRoomNumber: string) => {
    if (!transferStay) return;
    setTransferBusy(true);
    setError(null);
    try {
      const fromRoom = transferStay.roomNumber;
      await staffApi.post(`/guest-sessions/${transferStay._id}/transfer-room`, {
        targetRoomNumber,
      });
      setTransferStay(null);
      flashSuccess(
        `Moved guest stay from Room ${fromRoom} to Room ${targetRoomNumber}. Room ${targetRoomNumber}'s QR is now active with chat history preserved!`
      );
      await loadStaysAndLayout();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to transfer room'));
    } finally {
      setTransferBusy(false);
    }
  };

  const handleOpenQrModal = async (stay: GuestStayRecord) => {
    try {
      const res = await staffApi.get<
        ApiSuccessResponse<{ stay: GuestStayRecord; qrCodes: QRCodeRecord[] }>
      >(`/guest-sessions/${stay._id}`);
      setSelectedStayModal(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch QR codes'));
    }
  };

  const handleCheckOut = async (stay: GuestStayRecord) => {
    if (
      !window.confirm(
        `Check out Room ${stay.roomNumber}? All QR codes for this room will deactivate immediately.`
      )
    ) {
      return;
    }

    try {
      await staffApi.post(`/guest-sessions/${stay._id}/check-out`);
      await loadStaysAndLayout();
    } catch (err) {
      setError(extractErrorMessage(err, 'Check-out failed'));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Theatre-Seat Style Floor & Room Booking Board */}
      <div className="lg:col-span-6 card-surface p-6 space-y-5 h-fit border-t-4 border-t-[#C89B3C]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DACB] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-[#111111]">
                Book a Room (Check-In)
              </h2>
              <p className="text-[11px] text-neutral-600">
                {maintenanceMode
                  ? 'Maintenance Mode ON: tap any available or maintenance room to toggle status.'
                  : 'Select a floor, then tap any bold available room block to check in & activate its room QR.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rooms.length === 0}
              onClick={() => setMaintenanceMode((v) => !v)}
              className={
                maintenanceMode
                  ? 'btn-black !py-1.5 !px-3 !text-xs border-[#C89B3C]'
                  : 'btn-outline !py-1.5 !px-3 !text-xs'
              }
            >
              <Wrench className="h-3.5 w-3.5 text-[#C89B3C]" />
              {maintenanceMode ? 'Done Maintenance' : 'Maintenance'}
            </button>

            <button
              type="button"
              disabled={rooms.length === 0}
              onClick={() => setShowAllRoomQrs(true)}
              className="btn-outline !py-1.5 !px-3 !text-xs !text-[#9A7018]"
            >
              <QrCode className="h-3.5 w-3.5" />
              Room QR Codes
            </button>
          </div>
        </div>

        {successBanner && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{successBanner}</span>
          </div>
        )}

        {/* Summary Counters Configured by Admin */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-2 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Floors
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">{totalFloors}</div>
          </div>
          <div className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-2 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Rooms
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">{totalRooms}</div>
          </div>
          <div className="rounded-xl border border-[#DFC484] bg-[#FBF5E6] px-2 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7018]">
              Available
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">
              {totalAvailableCount}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-2 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
              Maint.
            </div>
            <div className="font-serif text-lg font-bold text-amber-900">
              {totalMaintenanceCount}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Step 1: Floor Selector Blocks (No Dropdown) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#111111]">
            <Layers className="h-3.5 w-3.5 text-[#C89B3C]" />
            1. Select Floor
          </div>

          {floorNumbers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DFC484] bg-[#F9F6F0] px-3.5 py-4 text-xs text-neutral-600 text-center">
              No floors or rooms configured yet. Ask Admin to set them up in{' '}
              <strong>Departments, Staff &amp; Rooms</strong>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {floorNumbers.map((fNum) => {
                const floorRooms = rooms.filter((r) => r.floor === fNum);
                const freeCount = floorRooms.filter(
                  (r) => !isRoomOccupied(r) && !isRoomMaintenance(r)
                ).length;
                const isSelected = selectedFloor === fNum;
                return (
                  <button
                    key={fNum}
                    type="button"
                    onClick={() => setSelectedFloor(fNum)}
                    className={`rounded-xl px-3.5 py-2 text-xs transition-all border-2 flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#111111] text-white border-[#111111] shadow-[0_4px_0_#C89B3C] -translate-y-0.5 font-bold'
                        : 'bg-white text-[#111111] border-[#DFC484] hover:border-[#C89B3C] hover:bg-[#FBF5E6] font-bold'
                    }`}
                  >
                    <span>Floor {fNum}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        isSelected
                          ? 'bg-[#C89B3C] text-[#111111]'
                          : 'bg-[#F9F6F0] text-neutral-700 border border-[#E2DACB]'
                      }`}
                    >
                      {freeCount}/{floorRooms.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Step 2: Theatre-Seat Style Room Block Map for Selected Floor */}
        {floorNumbers.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                2. Floor {selectedFloor} Rooms
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                  <span className="h-3 w-3 rounded border-2 border-[#C89B3C] bg-white inline-block" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                  <span className="h-3 w-3 rounded border border-amber-400 bg-amber-100 inline-block" />
                  Maintenance
                </span>
                <span className="inline-flex items-center gap-1.5 font-normal text-neutral-500">
                  <span className="h-3 w-3 rounded border border-neutral-300 bg-neutral-200 inline-block" />
                  Occupied
                </span>
              </div>
            </div>

            {/* Visual Corridor / Wing Bar */}
            <div className="mx-auto w-5/6 rounded-full bg-gradient-to-r from-transparent via-[#DFC484] to-transparent py-1 text-center text-[10px] font-bold uppercase tracking-[0.22em] text-[#6B4E12]">
              Floor {selectedFloor} Wing
            </div>

            {loading ? (
              <p className="text-xs text-neutral-600 py-8 text-center">Loading rooms...</p>
            ) : roomsOnSelectedFloor.length === 0 ? (
              <p className="text-xs text-neutral-600 py-8 text-center">
                No rooms configured on Floor {selectedFloor}. Ask Admin to add rooms in{' '}
                <strong>Departments, Staff & Rooms</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {roomsOnSelectedFloor.map((room) => {
                  const occupied = isRoomOccupied(room);
                  const maint = isRoomMaintenance(room);
                  const selectedForBooking = bookingRoom?._id === room._id;
                  const disabled = occupied || (!maintenanceMode && maint) || togglingRoomId === room._id;

                  return (
                    <button
                      key={room._id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleRoomBlockClick(room)}
                      title={
                        occupied
                          ? `Room ${room.roomNumber} is currently occupied`
                          : maintenanceMode
                          ? `Click to toggle maintenance for Room ${room.roomNumber}`
                          : maint
                          ? `Room ${room.roomNumber} is under maintenance`
                          : `Click to book Room ${room.roomNumber}`
                      }
                      className={`rounded-xl p-3 text-center transition-all border-2 flex flex-col items-center justify-center gap-0.5 ${
                        occupied
                          ? 'bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed font-normal shadow-none opacity-75'
                          : maint
                          ? `bg-amber-50 border-amber-300 text-amber-900 ${
                              maintenanceMode
                                ? 'cursor-pointer hover:bg-amber-100'
                                : 'cursor-not-allowed opacity-85'
                            }`
                          : selectedForBooking
                          ? 'bg-[#111111] border-[#C89B3C] text-[#F5D061] shadow-[0_4px_0_#C89B3C] -translate-y-0.5 cursor-pointer font-bold'
                          : 'bg-white border-[#DFC484] text-[#111111] hover:border-[#C89B3C] hover:bg-[#FBF5E6] hover:-translate-y-0.5 shadow-[0_3px_0_#DFC484] cursor-pointer font-bold'
                      }`}
                    >
                      <span
                        className={`text-base tracking-wide ${
                          occupied ? 'font-normal text-neutral-400' : 'font-bold'
                        }`}
                      >
                        {room.roomNumber}
                      </span>
                      <span
                        className={`text-[10px] capitalize inline-flex items-center gap-1 ${
                          occupied
                            ? 'font-normal text-neutral-400'
                            : maint
                            ? 'font-bold text-amber-800'
                            : selectedForBooking
                            ? 'text-[#DFC484] font-semibold'
                            : 'text-neutral-500 font-medium'
                        }`}
                      >
                        {maint && <Wrench className="h-2.5 w-2.5" />}
                        {occupied ? 'Occupied' : maint ? 'Maintenance' : room.roomType}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Checked-In Rooms List + Search & Due/Overdue Filters */}
      <div className="lg:col-span-6 card-surface p-6 border-t-4 border-t-[#111111] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-5 w-5 text-[#C89B3C]" />
            <h2 className="font-serif text-lg font-bold text-[#111111]">Checked-In Rooms</h2>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('active');
                setDueFilter('all');
              }}
              className={
                statusFilter === 'active'
                  ? 'btn-text-tab-active !text-xs'
                  : 'btn-text-tab !text-xs'
              }
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('checked_out');
                setDueFilter('all');
              }}
              className={
                statusFilter === 'checked_out'
                  ? 'btn-text-tab-active !text-xs'
                  : 'btn-text-tab !text-xs'
              }
            >
              Past Stays
            </button>
          </div>
        </div>

        {/* Search Box + Active Due/Overdue Filter Pills */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={staySearchQuery}
              onChange={(e) => setStaySearchQuery(e.target.value)}
              placeholder="Search by room number or guest name..."
              className="input-field !pl-9 !py-2 !text-xs"
            />
          </div>

          {statusFilter === 'active' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDueFilter('all')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                  dueFilter === 'all'
                    ? 'bg-[#111111] text-[#F5D061] border-[#111111]'
                    : 'bg-white text-neutral-700 border-[#E2DACB] hover:border-[#C89B3C]'
                }`}
              >
                All Active ({stays.length})
              </button>
              <button
                type="button"
                onClick={() => setDueFilter('due_today')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                  dueFilter === 'due_today'
                    ? 'bg-amber-600 text-white border-amber-700'
                    : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                }`}
              >
                Check-Out Due Today ({dueTodayCount})
              </button>
              <button
                type="button"
                onClick={() => setDueFilter('overdue')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold border transition ${
                  dueFilter === 'overdue'
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
                }`}
              >
                Overdue ({overdueCount})
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-neutral-600 py-10 text-center">Loading stays...</p>
        ) : filteredStays.length === 0 ? (
          <p className="text-sm text-neutral-600 py-10 text-center">
            No matching {statusFilter === 'active' ? 'active' : 'past'} stays found.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredStays.map((stay) => {
              const dueStatus =
                stay.status === 'active'
                  ? getStayDueStatus(stay.expectedCheckOutAt)
                  : 'on_schedule';

              return (
                <div
                  key={stay._id}
                  className={`card-3d-hover animate-fade-up-3d rounded-2xl border p-4 space-y-3 transition-all ${
                    dueStatus === 'overdue'
                      ? 'border-red-300 bg-red-50/40'
                      : dueStatus === 'due_today'
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-[#E2DACB] bg-[#F9F6F0]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="rounded-md bg-[#111111] px-2.5 py-0.5 text-xs font-bold text-[#F5D061]">
                          Room {stay.roomNumber}
                        </span>
                        <span className="text-xs font-medium text-neutral-600">
                          Check-out: {new Date(stay.expectedCheckOutAt).toLocaleDateString()}
                        </span>
                        {dueStatus === 'overdue' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 border border-red-300 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            <AlertCircle className="h-3 w-3" />
                            Overdue
                          </span>
                        )}
                        {dueStatus === 'due_today' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Clock className="h-3 w-3" />
                            Due Today
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#111111]">
                        {stay.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')}
                      </div>
                    </div>

                    {stay.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void handleCheckOut(stay)}
                        className="btn-danger !py-1.5 !px-3 !text-xs"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Check Out
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E2DACB]/80">
                    <button
                      type="button"
                      onClick={() =>
                        setTranscriptStay({
                          stayId: stay._id,
                          roomNumber: stay.roomNumber,
                        })
                      }
                      className="btn-outline !py-1.5 !px-3 !text-xs"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 text-[#C89B3C]" />
                      View Chat
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleOpenQrModal(stay)}
                      className="btn-outline !py-1.5 !px-3 !text-xs !text-[#9A7018]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      View Room QR
                    </button>

                    {stay.status === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setExtendingStay(stay);
                            setExtendNights(1);
                          }}
                          className="btn-outline !py-1.5 !px-3 !text-xs"
                        >
                          <CalendarPlus className="h-3.5 w-3.5 text-[#C89B3C]" />
                          Extend
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTransferStay(stay);
                            setTransferFloor(floorNumbers[0] ?? 1);
                          }}
                          className="btn-outline !py-1.5 !px-3 !text-xs"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5 text-[#C89B3C]" />
                          Move Room
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Prompt Guest Name(s) Immediately When an Available Room Block Is Clicked */}
      {bookingRoom && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBookingRoom(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleConfirmRoomBooking(e)}
            className="bg-white border-2 border-[#C89B3C] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-pop-in-3d"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2DACB] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#F5D061]">
                  <Building2 className="h-5 w-5 text-[#C89B3C]" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7018]">
                    Floor {bookingRoom.floor} • {bookingRoom.roomType}
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#111111]">
                    Book Room {bookingRoom.roomNumber}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBookingRoom(null)}
                className="btn-outline !p-1.5"
                aria-label="Close booking dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {bookingError && (
              <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {bookingError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Stay Duration (Nights) *
              </label>
              <input
                type="number"
                min={1}
                max={60}
                required
                value={nights}
                onChange={(e) => setNights(Math.max(1, Number(e.target.value) || 1))}
                className="input-field"
              />
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#111111]">
                  Guest Name(s) ({guests.length})
                </label>
                <button
                  type="button"
                  onClick={() => setGuests((prev) => [...prev, { firstName: '', lastName: '' }])}
                  className="btn-outline !py-1 !px-2.5 !text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Guest
                </button>
              </div>

              {guests.map((guest, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                    <span>Guest #{idx + 1}</span>
                    {guests.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setGuests((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      autoFocus={idx === 0}
                      placeholder="First Name *"
                      value={guest.firstName}
                      onChange={(e) => handleGuestField(idx, 'firstName', e.target.value)}
                      className="input-field !bg-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Last Name *"
                      value={guest.lastName}
                      onChange={(e) => handleGuestField(idx, 'lastName', e.target.value)}
                      className="input-field !bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-neutral-600">
              Checking in automatically activates <strong>Room {bookingRoom.roomNumber}</strong>’s
              permanent in-room QR code. Guests sign in using their <strong>Last Name</strong>.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBookingRoom(null)}
                className="btn-outline flex-1 py-2.5 text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-gold flex-1 py-2.5 text-xs">
                {submitting ? 'Checking In...' : 'Confirm Check-In & Activate QR'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Extend Stay Nights */}
      {extendingStay && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExtendingStay(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleExtendStay(e)}
            className="bg-white border-2 border-[#C89B3C] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl animate-pop-in-3d"
          >
            <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#111111]">
                  Extend Room {extendingStay.roomNumber}
                </h3>
                <p className="text-[11px] text-neutral-600">
                  Current checkout:{' '}
                  {new Date(extendingStay.expectedCheckOutAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExtendingStay(null)}
                className="btn-outline !p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setExtendNights(n)}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                    extendNights === n
                      ? 'bg-[#111111] text-[#F5D061] border-[#111111]'
                      : 'bg-[#F9F6F0] text-[#111111] border-[#DFC484]'
                  }`}
                >
                  +{n}N
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Additional Nights *
              </label>
              <input
                type="number"
                min={1}
                max={60}
                required
                value={extendNights}
                onChange={(e) => setExtendNights(Math.max(1, Number(e.target.value) || 1))}
                className="input-field"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExtendingStay(null)}
                className="btn-outline flex-1 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={extendingBusy} className="btn-gold flex-1 py-2 text-xs">
                {extendingBusy ? 'Updating...' : `Extend +${extendNights} Night(s)`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: One-Click Room Transfer */}
      {transferStay && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTransferStay(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border-2 border-[#C89B3C] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-pop-in-3d"
          >
            <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#111111]">
                  Move Room {transferStay.roomNumber}
                </h3>
                <p className="text-[11px] text-neutral-600">
                  Tap an available room below to transfer instantly (QR &amp; chat history stay synced).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferStay(null)}
                className="btn-outline !p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {availableTransferRooms.length === 0 ? (
              <p className="text-xs text-neutral-600 py-6 text-center">
                No available unoccupied rooms right now.
              </p>
            ) : (
              <>
                {floorNumbers.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {floorNumbers.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTransferFloor(f)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                          transferFloor === f
                            ? 'bg-[#111111] text-[#F5D061] border-[#111111]'
                            : 'bg-[#F9F6F0] text-[#111111] border-[#DFC484]'
                        }`}
                      >
                        Floor {f}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto">
                  {availableTransferRooms
                    .filter((r) => floorNumbers.length <= 1 || r.floor === transferFloor)
                    .map((room) => (
                      <button
                        key={room._id}
                        type="button"
                        disabled={transferBusy}
                        onClick={() => void handleTransferToRoom(room.roomNumber)}
                        className="rounded-xl border-2 border-[#DFC484] bg-[#FBF5E6] p-2.5 text-center hover:border-[#C89B3C] hover:bg-[#111111] hover:text-[#F5D061] transition font-bold text-sm"
                      >
                        <div>{room.roomNumber}</div>
                        <div className="text-[10px] font-medium capitalize opacity-75">
                          {room.roomType}
                        </div>
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {selectedStayModal && (
        <QrPrintModal
          stay={selectedStayModal.stay}
          qrCodes={selectedStayModal.qrCodes}
          onClose={() => setSelectedStayModal(null)}
          onStayUpdated={() => {
            void handleOpenQrModal(selectedStayModal.stay);
            void loadStaysAndLayout();
          }}
        />
      )}

      {showAllRoomQrs && (
        <RoomQrDirectoryModal
          canRegenerate={false}
          onClose={() => setShowAllRoomQrs(false)}
        />
      )}

      {transcriptStay && (
        <StayTranscriptModal
          stayId={transcriptStay.stayId}
          roomNumber={transcriptStay.roomNumber}
          onClose={() => setTranscriptStay(null)}
        />
      )}
    </div>
  );
};
