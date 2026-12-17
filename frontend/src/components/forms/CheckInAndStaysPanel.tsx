import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  DoorOpen,
  Layers,
  LogOut,
  MessageSquareText,
  Plus,
  QrCode,
  Trash2,
  UserCheck,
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

export const CheckInAndStaysPanel: React.FC<{ refreshTrigger?: number }> = ({
  refreshTrigger = 0,
}) => {
  const [stays, setStays] = useState<GuestStayRecord[]>([]);
  const [activeOccupiedNumbers, setActiveOccupiedNumbers] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<'active' | 'checked_out'>('active');
  const [loading, setLoading] = useState(true);

  // Admin-configured Floor & Room Layout for Theatre-Seat Style Booking
  const [totalFloors, setTotalFloors] = useState(1);
  const [totalRooms, setTotalRooms] = useState(0);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<number>(1);

  // Modal triggered immediately when clicking an available room block
  const [bookingRoom, setBookingRoom] = useState<RoomRecord | null>(null);
  const [nights, setNights] = useState(2);
  const [guests, setGuests] = useState<DraftGuest[]>([{ firstName: '', lastName: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [showAllRoomQrs, setShowAllRoomQrs] = useState(false);

  const [selectedStayModal, setSelectedStayModal] = useState<{
    stay: GuestStayRecord;
    qrCodes: QRCodeRecord[];
  } | null>(null);
  const [transcriptStay, setTranscriptStay] = useState<{
    stayId: string;
    roomNumber: string;
  } | null>(null);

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

  // Distinct floor numbers sorted ascending (always showing floors 1..totalFloors plus any extra room floors)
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

  const roomsOnSelectedFloor = useMemo(
    () => rooms.filter((r) => r.floor === selectedFloor),
    [rooms, selectedFloor]
  );

  const totalAvailableCount = useMemo(
    () => rooms.filter((r) => !isRoomOccupied(r)).length,
    [rooms, isRoomOccupied]
  );

  const handleGuestField = (idx: number, field: keyof DraftGuest, val: string) => {
    setGuests((prev) => prev.map((g, i) => (i === idx ? { ...g, [field]: val } : g)));
  };

  const openRoomBookingModal = (room: RoomRecord) => {
    if (isRoomOccupied(room)) return;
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
      setSuccessBanner(
        `Checked in Room ${bookedNumber} (${guestSummary}). Room ${bookedNumber}'s in-room QR portal is now active!`
      );
      setTimeout(() => setSuccessBanner(null), 6500);
      await loadStaysAndLayout();
    } catch (err) {
      setBookingError(extractErrorMessage(err, 'Room booking failed'));
    } finally {
      setSubmitting(false);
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
        `Check out Room ${stay.roomNumber}? All QR codes for this room will expire immediately.`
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
                Select a floor, then tap any bold available room block to check in &amp; activate its room QR.
              </p>
            </div>
          </div>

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

        {successBanner && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{successBanner}</span>
          </div>
        )}

        {/* Summary Counters Configured by Admin */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-2.5 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Total Floors
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">{totalFloors}</div>
          </div>
          <div className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-2.5 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Total Rooms
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">{totalRooms}</div>
          </div>
          <div className="rounded-xl border border-[#DFC484] bg-[#FBF5E6] px-2.5 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7018]">
              Available
            </div>
            <div className="font-serif text-lg font-bold text-[#111111]">
              {totalAvailableCount}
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
                const freeCount = floorRooms.filter((r) => !isRoomOccupied(r)).length;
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
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                <span className="h-3 w-3 rounded border-2 border-[#C89B3C] bg-white inline-block" />
                Available (Bold)
              </span>
              <span className="inline-flex items-center gap-1.5 font-normal text-neutral-500">
                <span className="h-3 w-3 rounded border border-neutral-300 bg-neutral-200 inline-block" />
                Occupied
              </span>
            </div>
          </div>

          {/* Visual Corridor / Wing Bar (Theatre Screen Aesthetic) */}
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
                const selectedForBooking = bookingRoom?._id === room._id;

                return (
                  <button
                    key={room._id}
                    type="button"
                    disabled={occupied}
                    onClick={() => openRoomBookingModal(room)}
                    title={
                      occupied
                        ? `Room ${room.roomNumber} is currently occupied`
                        : `Click to book Room ${room.roomNumber}`
                    }
                    className={`rounded-xl p-3 text-center transition-all border-2 flex flex-col items-center justify-center gap-0.5 ${
                      occupied
                        ? 'bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed font-normal shadow-none opacity-75'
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
                      className={`text-[10px] capitalize ${
                        occupied
                          ? 'font-normal text-neutral-400'
                          : selectedForBooking
                          ? 'text-[#DFC484] font-semibold'
                          : 'text-neutral-500 font-medium'
                      }`}
                    >
                      {occupied ? 'Occupied' : room.roomType}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          </div>
        )}
      </div>

      {/* Right: Checked-In Rooms List */}
      <div className="lg:col-span-6 card-surface p-6 border-t-4 border-t-[#111111]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4 mb-4">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-5 w-5 text-[#C89B3C]" />
            <h2 className="font-serif text-lg font-bold text-[#111111]">Checked-In Rooms</h2>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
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
              onClick={() => setStatusFilter('checked_out')}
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

        {loading ? (
          <p className="text-xs text-neutral-600 py-10 text-center">Loading stays...</p>
        ) : stays.length === 0 ? (
          <p className="text-sm text-neutral-600 py-10 text-center">
            No {statusFilter === 'active' ? 'active' : 'past'} rooms found.
          </p>
        ) : (
          <div className="space-y-3">
            {stays.map((stay) => (
              <div
                key={stay._id}
                className="card-3d-hover animate-fade-up-3d rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-4 flex flex-wrap items-center justify-between gap-4 transition-all"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="rounded-md bg-[#111111] px-2.5 py-0.5 text-xs font-bold text-[#F5D061]">
                      Room {stay.roomNumber}
                    </span>
                    <span className="text-xs font-medium text-neutral-600">
                      Check-out: {new Date(stay.expectedCheckOutAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#111111]">
                    {stay.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTranscriptStay({
                        stayId: stay._id,
                        roomNumber: stay.roomNumber,
                      })
                    }
                    className="btn-outline !py-2 !px-3.5 !text-xs"
                  >
                    <MessageSquareText className="h-3.5 w-3.5 text-[#C89B3C]" />
                    View Chat
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleOpenQrModal(stay)}
                    className="btn-outline !text-xs !text-[#9A7018]"
                  >
                    <QrCode className="h-4 w-4" />
                    View Room QR
                  </button>

                  {stay.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleCheckOut(stay)}
                      className="btn-danger !py-2 !px-3.5 !text-xs"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Check Out
                    </button>
                  )}
                </div>
              </div>
            ))}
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
              permanent in-room QR code. Guests sign in using{' '}
              <strong>Room {bookingRoom.roomNumber}</strong> and their <strong>Last Name</strong>.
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
