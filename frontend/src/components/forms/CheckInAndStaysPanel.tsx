import React, { useCallback, useEffect, useState } from 'react';
import {
  DoorOpen,
  LogOut,
  Plus,
  QrCode,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse, GuestStayRecord, QRCodeRecord } from '../../types';
import { QrPrintModal } from '../notifications/QrPrintModal';

interface DraftGuest {
  firstName: string;
  lastName: string;
}

export const CheckInAndStaysPanel: React.FC<{ refreshTrigger?: number }> = ({
  refreshTrigger = 0,
}) => {
  const [stays, setStays] = useState<GuestStayRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'active' | 'checked_out'>('active');
  const [loading, setLoading] = useState(true);

  const [roomNumber, setRoomNumber] = useState('');
  const [nights, setNights] = useState(2);
  const [guests, setGuests] = useState<DraftGuest[]>([{ firstName: '', lastName: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedStayModal, setSelectedStayModal] = useState<{
    stay: GuestStayRecord;
    qrCodes: QRCodeRecord[];
  } | null>(null);

  const loadStays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await staffApi.get<ApiSuccessResponse<GuestStayRecord[]>>(
        `/guest-sessions?status=${statusFilter}`
      );
      setStays(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load stays'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadStays();
  }, [loadStays, refreshTrigger]);

  const handleGuestField = (idx: number, field: keyof DraftGuest, val: string) => {
    setGuests((prev) => prev.map((g, i) => (i === idx ? { ...g, [field]: val } : g)));
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const expectedCheckOutAt = new Date(
        Date.now() + Math.max(1, nights) * 24 * 60 * 60 * 1000
      ).toISOString();

      const res = await staffApi.post<
        ApiSuccessResponse<{ stay: GuestStayRecord; qrCodes: QRCodeRecord[] }>
      >('/guest-sessions/check-in', {
        roomNumber: roomNumber.trim(),
        expectedCheckOutAt,
        guests: guests.map((g, idx) => ({
          firstName: g.firstName.trim(),
          lastName: g.lastName.trim(),
          isPrimary: idx === 0,
        })),
      });

      setRoomNumber('');
      setGuests([{ firstName: '', lastName: '' }]);
      setSelectedStayModal({
        stay: res.data.data.stay,
        qrCodes: res.data.data.qrCodes,
      });
      await loadStays();
    } catch (err) {
      setError(extractErrorMessage(err, 'Check-in failed'));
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
      await loadStays();
    } catch (err) {
      setError(extractErrorMessage(err, 'Check-out failed'));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Simple Check-In Form */}
      <form
        onSubmit={(e) => void handleCheckInSubmit(e)}
        className="lg:col-span-5 card-surface p-6 space-y-4 h-fit border-t-4 border-t-[#C89B3C]"
      >
        <div className="flex items-center gap-2.5 border-b border-[#E2DACB] pb-3">
          <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
            <UserCheck className="h-4 w-4" />
          </div>
          <h2 className="font-serif text-lg font-bold text-[#111111]">New Guest Check-In</h2>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Room Number *
            </label>
            <input
              type="text"
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 102"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Stay Nights *
            </label>
            <input
              type="number"
              min={1}
              max={60}
              required
              value={nights}
              onChange={(e) => setNights(Number(e.target.value))}
              className="input-field"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#111111]">
              Guest Names ({guests.length})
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

        <button type="submit" disabled={submitting} className="btn-gold w-full py-3">
          {submitting ? 'Generating QR Code...' : 'Check In & Show QR Code'}
        </button>
      </form>

      {/* Right: Checked-In Rooms List */}
      <div className="lg:col-span-7 card-surface p-6 border-t-4 border-t-[#111111]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4 mb-4">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-5 w-5 text-[#C89B3C]" />
            <h2 className="font-serif text-lg font-bold text-[#111111]">Checked-In Rooms</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={
                statusFilter === 'active'
                  ? 'btn-black !py-1.5 !px-3.5 !text-xs'
                  : 'btn-outline !py-1.5 !px-3.5 !text-xs'
              }
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('checked_out')}
              className={
                statusFilter === 'checked_out'
                  ? 'btn-black !py-1.5 !px-3.5 !text-xs'
                  : 'btn-outline !py-1.5 !px-3.5 !text-xs'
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

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenQrModal(stay)}
                    className="btn-gold !py-2 !px-3.5 !text-xs"
                  >
                    <QrCode className="h-4 w-4" />
                    Show QR ({stay.qrCodes?.length ?? stay.guests.length})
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

      {selectedStayModal && (
        <QrPrintModal
          stay={selectedStayModal.stay}
          qrCodes={selectedStayModal.qrCodes}
          onClose={() => setSelectedStayModal(null)}
          onStayUpdated={() => {
            void handleOpenQrModal(selectedStayModal.stay);
            void loadStays();
          }}
        />
      )}
    </div>
  );
};
