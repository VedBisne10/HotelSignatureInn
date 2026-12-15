import React, { useState } from 'react';
import {
  Building2,
  Copy,
  ExternalLink,
  Printer,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse, GuestStayRecord, QRCodeRecord } from '../../types';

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
      <div className="bg-[#F9F6F0] border-2 border-[#C89B3C] rounded-3xl max-w-4xl w-full p-6 md:p-8 shadow-2xl my-8 print:bg-white print:border-none print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4 mb-5">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#111111]">
              Room {stay.roomNumber} — Guest QR Passes
            </h2>
            <p className="text-xs font-medium text-neutral-600 mt-0.5 flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5 text-[#9A7018]" />
              Connect phone to the same Wi-Fi network as this laptop to scan & open directly.
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-black !py-2 !px-4 !text-xs"
            >
              <Printer className="h-4 w-4 text-[#C89B3C]" />
              Print QR Cards
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-outline !p-2"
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

        <div className="grid gap-5 sm:grid-cols-2">
          {qrCodes.map((qr) => (
            <div
              key={qr._id}
              className="card-surface p-5 flex flex-col items-center text-center border-2 border-[#DFC484]"
            >
              <div className="flex items-center justify-between w-full mb-3 border-b border-[#E2DACB] pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                  <Building2 className="h-4 w-4 text-[#C89B3C]" />
                  Hotel Signature Inn • Room {qr.roomNumber}
                </span>
                <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-bold text-[#F5D061]">
                  {qr.status}
                </span>
              </div>

              {qr.qrDataUrl && (
                <div className="rounded-2xl border-2 border-[#111111] bg-white p-3 mb-3">
                  <img
                    src={qr.qrDataUrl}
                    alt={`QR Code for ${qr.guestFirstName} ${qr.guestLastName}`}
                    className="h-44 w-44"
                  />
                </div>
              )}

              <div className="font-serif text-lg font-bold text-[#111111]">
                {qr.guestFirstName} {qr.guestLastName}
              </div>
              <div className="text-xs text-neutral-700 mt-1">
                Room: <strong>{qr.roomNumber}</strong> • Last Name:{' '}
                <strong>{qr.guestLastName}</strong>
              </div>
              <div className="text-[11px] font-medium text-[#9A7018] mt-1 px-2 print:hidden">
                Scan to open Hotel Signature Inn Concierge
              </div>

              {qr.status === 'active' && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 print:hidden">
                  <a
                    href={`/chat/${qr.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-gold !py-2 !px-3.5 !text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Chat
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(qr)}
                    className="btn-outline !py-2 !px-3.5 !text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedId === qr._id ? 'Copied!' : 'Copy Link'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {stay.status === 'active' && (
          <form
            onSubmit={(e) => void handleAddGuestMember(e)}
            className="mt-6 border-t border-[#E2DACB] pt-5 flex flex-wrap items-end gap-3 print:hidden"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Add Guest First Name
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
                placeholder="e.g. Winston"
                className="input-field"
              />
            </div>
            <button
              type="submit"
              disabled={addingGuest || !firstName.trim() || !lastName.trim()}
              className="btn-black !py-2.5 !px-4 !text-xs"
            >
              <UserPlus className="h-4 w-4 text-[#C89B3C]" />
              Add Guest & QR
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
