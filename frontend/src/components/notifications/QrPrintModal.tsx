import React, { useEffect, useState } from 'react';
import {
  Building2,
  Copy,
  ExternalLink,
  Printer,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse, GuestStayRecord, HotelProfile, QRCodeRecord } from '../../types';

interface QrPrintModalProps {
  stay: GuestStayRecord;
  qrCodes: QRCodeRecord[];
  onClose: () => void;
  onStayUpdated: () => void;
}

export const QrPrintModal: React.FC<QrPrintModalProps> = ({
  stay,
  qrCodes,
  onClose,
  onStayUpdated,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addingGuest, setAddingGuest] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hotelProfile, setHotelProfile] = useState<HotelProfile | null>(null);

  useEffect(() => {
    staffApi
      .get<ApiSuccessResponse<HotelProfile>>('/hotels/profile')
      .then((res) => setHotelProfile(res.data.data))
      .catch(() => undefined);
  }, []);

  const primaryRoomQr = qrCodes[0];

  const handleCopy = async (qr: QRCodeRecord) => {
    await navigator.clipboard.writeText(qr.guestChatUrl);
    setCopiedId(qr._id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleAddGuestMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    setAddingGuest(true);
    setError(null);
    try {
      await staffApi.post<ApiSuccessResponse<unknown>>(`/guest-sessions/${stay._id}/guests`, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setFirstName('');
      setLastName('');
      onStayUpdated();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add guest member'));
    } finally {
      setAddingGuest(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#F9F6F0] border-2 border-[#C89B3C] rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl my-8 print:bg-white print:border-none print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4 mb-5">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#111111]">
              Room {stay.roomNumber} — Permanent Room QR
            </h2>
            <p className="text-xs font-medium text-neutral-600 mt-0.5 flex items-center gap-1.5 print:hidden">
              <Wifi className="h-3.5 w-3.5 text-[#9A7018]" />
              All registered guests in Room {stay.roomNumber} scan this same QR and enter Room {stay.roomNumber} + their Last Name.
            </p>
          </div>
          <div className="flex items-center gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-outline !text-xs"
            >
              <Printer className="h-4 w-4 text-[#C89B3C]" />
              Print Room QR
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-outline !p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700 print:hidden">
            {error}
          </div>
        )}

        {primaryRoomQr && (
          <div className="card-surface p-6 flex flex-col items-center text-center border-2 border-[#DFC484] max-w-md mx-auto">
            <div className="flex items-center justify-between w-full mb-3 border-b border-[#E2DACB] pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                <Building2 className="h-4 w-4 text-[#C89B3C]" />
                Hotel Signature Inn • Room {stay.roomNumber}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold print:hidden ${
                  stay.status === 'active'
                    ? 'bg-[#111111] text-[#F5D061]'
                    : 'bg-neutral-200 text-neutral-700'
                }`}
              >
                {stay.status === 'active' ? 'Active' : 'Checked Out'}
              </span>
            </div>

            {primaryRoomQr.qrDataUrl && (
              <div className="rounded-2xl border-2 border-[#111111] bg-white p-3 mb-3">
                <img
                  src={primaryRoomQr.qrDataUrl}
                  alt={`Permanent QR Code for Room ${stay.roomNumber}`}
                  className="h-44 w-44"
                />
              </div>
            )}

            <div className="font-serif text-xl font-bold text-[#111111]">
              Room {stay.roomNumber} Guest Portal
            </div>
            <div className="mt-2 rounded-xl bg-[#FBF5E6] border border-[#DFC484] px-3 py-2 text-xs text-[#111111] w-full">
              Scan QR &amp; sign in with <strong>Room {stay.roomNumber}</strong> +{' '}
              <strong>Your Last Name</strong>
            </div>

            {(hotelProfile?.wifiSsid || hotelProfile?.wifiPassword) && (
              <div className="mt-2 rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-3 py-2 text-[11px] text-[#111111] w-full space-y-0.5">
                <div className="inline-flex items-center justify-center gap-1 font-bold text-[#9A7018]">
                  <Wifi className="h-3 w-3" />
                  <span>Hotel Wi-Fi</span>
                </div>
                {hotelProfile.wifiSsid && (
                  <div>
                    <span className="text-neutral-600">Network: </span>
                    <strong className="font-mono">{hotelProfile.wifiSsid}</strong>
                  </div>
                )}
                {hotelProfile.wifiPassword && (
                  <div>
                    <span className="text-neutral-600">Password: </span>
                    <strong className="font-mono">{hotelProfile.wifiPassword}</strong>
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 text-xs text-neutral-700 flex items-center justify-center gap-1.5 flex-wrap print:hidden">
              <Users className="h-3.5 w-3.5 text-[#9A7018]" />
              <span>Authorized Guests:</span>
              <strong>
                {stay.guests.map((g) => `${g.firstName} ${g.lastName}`).join(', ')}
              </strong>
            </div>

            {stay.status === 'active' && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 print:hidden">
                <a
                  href={`/chat/${primaryRoomQr.qrToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline !text-xs !text-[#9A7018]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Portal
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopy(primaryRoomQr)}
                  className="btn-outline !text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedId === primaryRoomQr._id ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
            )}
          </div>
        )}

        {stay.status === 'active' && (
          <form
            onSubmit={(e) => void handleAddGuestMember(e)}
            className="mt-6 border-t border-[#E2DACB] pt-5 flex flex-wrap items-end gap-3 print:hidden"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Add Roommate First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Alex"
                className="input-field"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-bold text-[#111111] mb-1">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Parker"
                className="input-field"
              />
            </div>
            <button
              type="submit"
              disabled={addingGuest || !firstName.trim() || !lastName.trim()}
              className="btn-black !py-2.5 !px-4 !text-xs"
            >
              <UserPlus className="h-4 w-4 text-[#C89B3C]" />
              Add Guest to Room
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
