import React, { useState } from 'react';
import {
  Building2,
  Copy,
  ExternalLink,
  Printer,
  RefreshCw,
  UserPlus,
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
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [addingGuest, setAddingGuest] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async (qr: QRCodeRecord) => {
    await navigator.clipboard.writeText(qr.guestChatUrl);
    setCopiedId(qr._id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleRegenerate = async (qrId: string) => {
    setRegeneratingId(qrId);
    setError(null);
    try {
      await staffApi.post(`/qr-codes/${qrId}/regenerate`);
      onStayUpdated();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to regenerate QR code'));
    } finally {
      setRegeneratingId(null);
    }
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
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-ivory-100 border border-stone-200 rounded-3xl max-w-4xl w-full p-6 md:p-8 shadow-luxury-lg my-8 print:bg-white print:border-none print:shadow-none">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4 mb-6">
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              Room {stay.roomNumber} — Welcome QR Concierge Passes
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Present to each registered guest upon check-in. Verified via Room Number & Last Name.
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-espresso-900 px-4 py-2 text-xs font-semibold text-white hover:bg-espresso-800 shadow-sm transition"
            >
              <Printer className="h-3.5 w-3.5 text-champagne-200" />
              Print Welcome Cards
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white p-2 text-stone-500 hover:text-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 print:hidden">
            {error}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          {qrCodes.map((qr) => (
            <div
              key={qr._id}
              className="rounded-2xl border border-champagne-200/90 bg-white p-5 flex flex-col items-center text-center shadow-luxury"
            >
              <div className="flex items-center justify-between w-full mb-3 border-b border-stone-100 pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-serif font-semibold text-stone-800">
                  <Building2 className="h-3.5 w-3.5 text-champagne-600" />
                  Hotel Signature Inn • Suite {qr.roomNumber}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    qr.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {qr.status}
                </span>
              </div>

              {qr.qrDataUrl && (
                <div className="rounded-2xl border border-champagne-200/70 bg-ivory-50 p-3 mb-3">
                  <img
                    src={qr.qrDataUrl}
                    alt={`QR Code for ${qr.guestFirstName} ${qr.guestLastName}`}
                    className="h-40 w-40 rounded-lg bg-white p-1"
                  />
                </div>
              )}

              <div className="font-serif text-base font-semibold text-stone-900">
                {qr.guestFirstName} {qr.guestLastName}
              </div>
              <div className="text-xs text-stone-500 mt-1">
                Scan to chat • Verify with Room <strong className="text-stone-800">{qr.roomNumber}</strong> &
                Last Name <strong className="text-stone-800">{qr.guestLastName}</strong>
              </div>

              {qr.status === 'active' && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => void handleCopy(qr)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-ivory-100 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200/60"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedId === qr._id ? 'Copied!' : 'Copy Link'}
                  </button>
                  <a
                    href={`/chat/${qr.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-champagne-200 bg-champagne-50 px-3 py-1.5 text-xs font-semibold text-champagne-700 hover:bg-champagne-100"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open Guest Chat
                  </a>
                  <button
                    type="button"
                    disabled={regeneratingId === qr._id}
                    onClick={() => void handleRegenerate(qr._id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-600 hover:bg-stone-100 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reissue
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {stay.status === 'active' && (
          <form
            onSubmit={(e) => void handleAddGuestMember(e)}
            className="mt-6 border-t border-stone-200 pt-5 flex flex-wrap items-end gap-3 print:hidden"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Additional Guest First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:outline-none"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-medium text-stone-600 mb-1">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Winston"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={addingGuest || !firstName.trim() || !lastName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-espresso-900 px-4 py-2 text-xs font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm"
            >
              <UserPlus className="h-3.5 w-3.5 text-champagne-200" />
              Add Guest & Issue QR
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
