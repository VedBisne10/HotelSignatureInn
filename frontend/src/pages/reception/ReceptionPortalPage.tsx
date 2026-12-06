import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, QrCode } from 'lucide-react';
import { CheckInAndStaysPanel } from '../../components/forms/CheckInAndStaysPanel';
import { StaffShellLayout } from '../../components/layout/StaffShellLayout';
import { StayTranscriptModal } from '../../components/notifications/StayTranscriptModal';
import { RequestTicketCard } from '../../components/requests/RequestTicketCard';
import { useAuth } from '../../context/AuthContext';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  RequestStatus,
  ServiceRequest,
} from '../../types';
import { playNewRequestChime } from '../../utils/soundAlert';

export const ReceptionPortalPage: React.FC = () => {
  const { staffToken } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);

  const [activeTab, setActiveTab] = useState<'stays' | 'desk_queue'>('stays');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [deskRequests, setDeskRequests] = useState<ServiceRequest[]>([]);
  const [stayRefreshTick, setStayRefreshTick] = useState(0);
  const [transcriptModal, setTranscriptModal] = useState<{
    stayId: string;
    roomNumber: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReceptionQueue = useCallback(async () => {
    try {
      const res = await staffApi.get<ApiSuccessResponse<ServiceRequest[]>>(
        '/requests?department=reception'
      );
      setDeskRequests(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load Reception queue'));
    }
  }, []);

  useEffect(() => {
    void loadReceptionQueue();
  }, [loadReceptionQueue]);

  useEffect(() => {
    if (!socket) return;

    const handleTicketEvent = (incoming: ServiceRequest) => {
      setDeskRequests((prev) => {
        if (incoming.department !== 'reception') {
          return prev.filter((r) => r._id !== incoming._id);
        }
        const exists = prev.some((r) => r._id === incoming._id);
        return exists
          ? prev.map((r) => (r._id === incoming._id ? incoming : r))
          : [incoming, ...prev];
      });
    };

    const onCreated = (incoming: ServiceRequest) => {
      if (incoming.department === 'reception') {
        handleTicketEvent(incoming);
        if (soundEnabled) playNewRequestChime();
      }
    };

    const onStayCheckedOut = () => setStayRefreshTick((n) => n + 1);

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.STAY_CHECKED_OUT, onStayCheckedOut);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.STAY_CHECKED_OUT, onStayCheckedOut);
    };
  }, [socket, soundEnabled]);

  const handleUpdateStatus = async (requestId: string, status: RequestStatus) => {
    try {
      const res = await staffApi.patch<ApiSuccessResponse<ServiceRequest>>(
        `/requests/${requestId}/status`,
        { status }
      );
      setDeskRequests((prev) =>
        prev.map((r) => (r._id === res.data.data._id ? res.data.data : r))
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleReassign = async (requestId: string, department: DepartmentCode) => {
    try {
      await staffApi.patch(`/requests/${requestId}/reassign`, { department });
      await loadReceptionQueue();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to reassign request'));
    }
  };

  const openReceptionCount = deskRequests.filter(
    (r) => r.status === 'pending' || r.status === 'in_progress'
  ).length;

  return (
    <StaffShellLayout
      title="Front Desk & Guest Reception"
      subtitle="Welcome arriving guests, issue bespoke per-guest QR passes, and assist with escalated Front Desk requests."
      isSocketConnected={isConnected}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((v) => !v)}
    >
      {error && (
        <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 text-xs shadow-sm mb-6">
        <button
          type="button"
          onClick={() => setActiveTab('stays')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            activeTab === 'stays'
              ? 'bg-espresso-900 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <QrCode className="h-4 w-4 text-champagne-500" />
          Check-In & Guest QR Passes
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('desk_queue')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${
            activeTab === 'desk_queue'
              ? 'bg-espresso-900 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <AlertTriangle className="h-4 w-4 text-champagne-500" />
          Front Desk & Escalations
          {openReceptionCount > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {openReceptionCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'stays' ? (
        <CheckInAndStaysPanel refreshTrigger={stayRefreshTick} />
      ) : deskRequests.length === 0 ? (
        <div className="rounded-3xl border border-stone-200/90 bg-white p-14 text-center shadow-luxury">
          <p className="font-serif text-lg font-semibold text-stone-800">
            Front Desk Queue Clear
          </p>
          <p className="text-xs text-stone-500 mt-1">
            Any guest inquiry requiring personal Reception attention will appear here immediately.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {deskRequests.map((req) => (
            <RequestTicketCard
              key={req._id}
              request={req}
              onUpdateStatus={handleUpdateStatus}
              canReassign
              onReassign={handleReassign}
              onViewTranscript={(stayId, roomNumber) =>
                setTranscriptModal({ stayId, roomNumber })
              }
            />
          ))}
        </div>
      )}

      {transcriptModal && (
        <StayTranscriptModal
          stayId={transcriptModal.stayId}
          roomNumber={transcriptModal.roomNumber}
          onClose={() => setTranscriptModal(null)}
        />
      )}
    </StaffShellLayout>
  );
};
