import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Copy,
  ExternalLink,
  Layers,
  Printer,
  RefreshCw,
  Wifi,
  X,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse, HotelProfile, QRCodeRecord } from '../../types';

interface RoomQrDirectoryModalProps {
  canRegenerate?: boolean;
  initialRoomNumber?: string | null;
  onClose: () => void;
}

export const RoomQrDirectoryModal: React.FC<RoomQrDirectoryModalProps> = ({
  canRegenerate = false,
  initialRoomNumber = null,
  onClose,
}) => {
  const [roomQrs, setRoomQrs] = useState<QRCodeRecord[]>([]);
  const [hotelProfile, setHotelProfile] = useState<HotelProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | 'all'>('all');
  const [focusedRoom, setFocusedRoom] = useState<string | null>(initialRoomNumber);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regeneratingRoom, setRegeneratingRoom] = useState<string | null>(null);

  const loadRoomQrs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [qrRes, profileRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<QRCodeRecord[]>>('/qr-codes/rooms'),
        staffApi
          .get<ApiSuccessResponse<HotelProfile>>('/hotels/profile')
          .catch(() => null),
      ]);
      setRoomQrs(qrRes.data.data);
      if (profileRes?.data?.data) {
        setHotelProfile(profileRes.data.data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load room QR codes'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoomQrs();
  }, [loadRoomQrs]);

  const floors = useMemo(() => {
    const set = new Set<number>();
    for (const qr of roomQrs) {
      set.add(qr.floor ?? 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [roomQrs]);

  const displayedQrs = useMemo(() => {
    if (focusedRoom) {
      return roomQrs.filter(
        (qr) => qr.roomNumber.trim().toLowerCase() === focusedRoom.trim().toLowerCase()
      );
    }
    if (selectedFloor === 'all') {
      return roomQrs;
    }
    return roomQrs.filter((qr) => (qr.floor ?? 1) === selectedFloor);
  }, [roomQrs, focusedRoom, selectedFloor]);

  const handleCopy = async (qr: QRCodeRecord) => {
    await navigator.clipboard.writeText(qr.guestChatUrl);
    setCopiedId(qr._id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleRegenerate = async (roomNumber: string) => {
    if (
      !window.confirm(
        `Regenerate Room ${roomNumber}'s permanent QR code? Any previously printed QR stand in Room ${roomNumber} will stop working until replaced with the new card.`
      )
    ) {
      return;
    }

    setRegeneratingRoom(roomNumber);
    setError(null);
    try {
      await staffApi.post<ApiSuccessResponse<QRCodeRecord>>(
        `/qr-codes/room/${encodeURIComponent(roomNumber)}/regenerate`
      );
      await loadRoomQrs();
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to regenerate QR for Room ${roomNumber}`));
    } finally {
      setRegeneratingRoom(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#F9F6F0] border-2 border-[#C89B3C] rounded-3xl max-w-5xl w-full p-6 md:p-8 shadow-2xl my-8 max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible print:bg-white print:border-none print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DACB] pb-4 mb-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#111111]">
              {focusedRoom
                ? `Room ${focusedRoom} — Permanent In-Room QR Card`
                : 'Permanent Hotel Room QR Codes'}
            </h2>
            <p className="text-xs font-medium text-neutral-600 mt-0.5 flex items-center gap-1.5 print:hidden">
              <Wifi className="h-3.5 w-3.5 text-[#9A7018]" />
              Print once and place inside each room. Each QR activates automatically on check-in and returns to standby on check-out.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            {focusedRoom && (
              <button
                type="button"
                onClick={() => setFocusedRoom(null)}
                className="btn-outline !py-2 !px-3.5 !text-xs"
              >
                Show All Rooms ({roomQrs.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={displayedQrs.length === 0}
              className="btn-gold !py-2 !px-4 !text-xs"
            >
              <Printer className="h-4 w-4" />
              Print {focusedRoom ? `Room ${focusedRoom} QR` : 'Room QR Cards'}
            </button>
            <button type="button" onClick={onClose} className="btn-outline !p-1.5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Floor Filter Pills */}
        {!focusedRoom && floors.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2 print:hidden">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#111111] mr-1">
              <Layers className="h-3.5 w-3.5 text-[#C89B3C]" />
              Filter:
            </span>
            <button
              type="button"
              onClick={() => setSelectedFloor('all')}
              className={
                selectedFloor === 'all'
                  ? 'btn-black !py-1.5 !px-3 !text-xs'
                  : 'btn-outline !py-1.5 !px-3 !text-xs'
              }
            >
              All Floors ({roomQrs.length})
            </button>
            {floors.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSelectedFloor(f)}
                className={
                  selectedFloor === f
                    ? 'btn-black !py-1.5 !px-3 !text-xs'
                    : 'btn-outline !py-1.5 !px-3 !text-xs'
                }
              >
                Floor {f}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700 print:hidden">
            {error}
          </div>
        )}

        {loading ? (
          <p className="py-12 text-center text-sm text-neutral-600">Loading room QR codes...</p>
        ) : displayedQrs.length === 0 ? (
          <p className="py-12 text-center text-sm text-neutral-600">
            No rooms configured yet. Save floors and rooms first to generate permanent Room QR codes.
          </p>
        ) : (
          <div
            className={`grid gap-5 ${
              displayedQrs.length === 1 ? 'max-w-md mx-auto' : 'sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {displayedQrs.map((qr) => {
              const isActive = qr.status === 'active';
              return (
                <div
                  key={qr._id || qr.roomNumber}
                  className="card-surface p-5 flex flex-col items-center text-center border-2 border-[#DFC484] break-inside-avoid"
                >
                  <div className="flex items-center justify-between w-full mb-3 border-b border-[#E2DACB] pb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                      <Building2 className="h-4 w-4 text-[#C89B3C]" />
                      Hotel Signature Inn
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold print:hidden ${
                        isActive
                          ? 'bg-[#111111] text-[#F5D061]'
                          : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {isActive ? 'Active (Checked-In)' : 'Standby (Empty)'}
                    </span>
                  </div>

                  {qr.qrDataUrl && (
                    <div className="rounded-2xl border-2 border-[#111111] bg-white p-3 mb-3">
                      <img
                        src={qr.qrDataUrl}
                        alt={`Permanent QR Code for Room ${qr.roomNumber}`}
                        className="h-44 w-44"
                      />
                    </div>
                  )}

                  <div className="font-serif text-xl font-bold text-[#111111]">
                    Room {qr.roomNumber}
                  </div>
                  {qr.floor !== undefined && (
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9A7018] mt-0.5">
                      Floor {qr.floor} {qr.roomType ? `• ${qr.roomType}` : ''}
                    </div>
                  )}

                  <div className="mt-2 rounded-xl bg-[#FBF5E6] border border-[#DFC484] px-3 py-2 text-xs text-[#111111] w-full">
                    Scan QR &amp; sign in with <strong>Room {qr.roomNumber}</strong> +{' '}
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

                  {qr.activeGuestNames && (
                    <div className="mt-2 text-[11px] font-medium text-emerald-800 print:hidden">
                      Checked-in: <strong>{qr.activeGuestNames}</strong>
                    </div>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 print:hidden">
                    <a
                      href={`/chat/${qr.qrToken}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-outline !py-1.5 !px-3 !text-xs !text-[#9A7018]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Portal
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopy(qr)}
                      className="btn-outline !py-1.5 !px-3 !text-xs"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedId === qr._id ? 'Copied!' : 'Copy Link'}
                    </button>
                    {canRegenerate && (
                      <button
                        type="button"
                        disabled={regeneratingRoom === qr.roomNumber}
                        onClick={() => void handleRegenerate(qr.roomNumber)}
                        className="btn-danger !py-1.5 !px-3 !text-xs"
                        title="Generate a replacement QR code if the physical card in this room was lost or replaced"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {regeneratingRoom === qr.roomNumber ? 'Replacing...' : 'Regenerate QR'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
