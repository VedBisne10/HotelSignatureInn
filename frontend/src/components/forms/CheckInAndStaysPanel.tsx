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
  email: string;
}

export const CheckInAndStaysPanel: React.FC<{ refreshTrigger?: number }> = ({
  refreshTrigger = 0,
}) => {
  const [stays, setStays] = useState<GuestStayRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'active' | 'checked_out'>('active');
  const [loading, setLoading] = useState(true);

  const [roomNumber, setRoomNumber] = useState('');
  const [nights, setNights] = useState(2);
  const [specialNotes, setSpecialNotes] = useState('');
  const [guests, setGuests] = useState<DraftGuest[]>([
    { firstName: '', lastName: '', email: '' },
  ]);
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
      setError(extractErrorMessage(err, 'Failed to load guest stays'));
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

  const handleAddGuestRow = () => {
    setGuests((prev) => [...prev, { firstName: '', lastName: '', email: '' }]);
  };

  const handleRemoveGuestRow = (idx: number) => {
    if (guests.length <= 1) return;
    setGuests((prev) => prev.filter((_, i) => i !== idx));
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
          email: g.email.trim() || undefined,
          isPrimary: idx === 0,
        })),
        specialNotes: specialNotes.trim() || undefined,
      });

      setRoomNumber('');
      setSpecialNotes('');
      setGuests([{ firstName: '', lastName: '', email: '' }]);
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
        `Check out Room ${stay.roomNumber}? All active guest QR codes and chat sessions for this room will be revoked immediately.`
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
      {/* Left: New Guest Check-In Form */}
      <form
        onSubmit={(e) => void handleCheckInSubmit(e)}
        className="lg:col-span-5 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-4 h-fit"
      >
        <div className="flex items-center gap-3 border-b border-stone-100 pb-3.5">
          <div className="h-9 w-9 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-serif text-base font-semibold text-stone-900">
              Guest Check-In & QR Issuance
            </h2>
            <p className="text-xs text-stone-500">
              Creates a personal QR welcome pass for every guest
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Room Number *
            </label>
            <input
              type="text"
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 102"
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-sm text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Stay Duration (Nights) *
            </label>
            <input
              type="number"
              min={1}
              max={60}
              required
              value={nights}
              onChange={(e) => setNights(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-sm text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-stone-700">
              Registered Room Guests ({guests.length})
            </label>
            <button
              type="button"
              onClick={handleAddGuestRow}
              className="inline-flex items-center gap-1 text-xs font-semibold text-champagne-600 hover:text-champagne-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Companion
            </button>
          </div>

          {guests.map((guest, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-stone-200 bg-ivory-100/70 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-stone-500">
                <span>
                  Guest #{idx + 1} {idx === 0 ? '(Primary)' : ''}
                </span>
                {guests.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveGuestRow(idx)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:outline-none"
                />
                <input
                  type="text"
                  required
                  placeholder="Last Name *"
                  value={guest.lastName}
                  onChange={(e) => handleGuestField(idx, 'lastName', e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:outline-none"
                />
              </div>
              <input
                type="email"
                placeholder="Email (optional)"
                value={guest.email}
                onChange={(e) => handleGuestField(idx, 'email', e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-champagne-500 focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Hospitality / Preferences Notes
          </label>
          <input
            type="text"
            value={specialNotes}
            onChange={(e) => setSpecialNotes(e.target.value)}
            placeholder="Anniversary stay, dietary preferences, VIP arrival..."
            className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-espresso-900 py-3 text-sm font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm transition"
        >
          {submitting ? 'Checking In & Creating Passes...' : 'Complete Check-In & Generate QR Passes'}
        </button>
      </form>

      {/* Right: Active / Past Stays List */}
      <div className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <DoorOpen className="h-5 w-5 text-champagne-600" />
            <h2 className="font-serif text-base font-semibold text-stone-900">
              In-House Guest Directory & QR Passes
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-stone-200 bg-ivory-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                statusFilter === 'active'
                  ? 'bg-espresso-900 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              In-House
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('checked_out')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                statusFilter === 'checked_out'
                  ? 'bg-espresso-900 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Checked Out
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-stone-500 py-10 text-center">Loading stays...</p>
        ) : stays.length === 0 ? (
          <p className="text-xs text-stone-500 py-10 text-center">
            No {statusFilter === 'active' ? 'in-house' : 'checked-out'} stays found.
          </p>
        ) : (
          <div className="space-y-3">
            {stays.map((stay) => (
              <div
                key={stay._id}
                className="rounded-2xl border border-stone-200/90 bg-ivory-50/70 p-4 flex flex-wrap items-center justify-between gap-4 hover:border-champagne-200 transition"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="rounded-md bg-champagne-50 border border-champagne-200 px-2.5 py-0.5 text-xs font-bold text-champagne-700">
                      Room {stay.roomNumber}
                    </span>
                    <span className="text-xs text-stone-500">
                      {stay.guests.length} {stay.guests.length === 1 ? 'Guest' : 'Guests'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-800">
                    {stay.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Expected Departure: {new Date(stay.expectedCheckOutAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenQrModal(stay)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-champagne-200 bg-champagne-50 px-3.5 py-2 text-xs font-semibold text-champagne-700 hover:bg-champagne-100 transition"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR Passes ({stay.qrCodes?.length ?? stay.guests.length})
                  </button>

                  {stay.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleCheckOut(stay)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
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
