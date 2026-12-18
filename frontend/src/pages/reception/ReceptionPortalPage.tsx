import React, { useCallback, useEffect, useState } from 'react';
import { ConciergeBell, QrCode } from 'lucide-react';
import { CheckInAndStaysPanel } from '../../components/forms/CheckInAndStaysPanel';
import { StaffShellLayout } from '../../components/layout/StaffShellLayout';
import { StayTranscriptModal } from '../../components/notifications/StayTranscriptModal';
import {
  RequestStatusUpdateOptions,
  RequestTicketCard,
} from '../../components/requests/RequestTicketCard';
import { useAuth } from '../../context/AuthContext';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  RequestStatus,
  ServiceRequest,
} from '../../types';
import {
  playNewRequestChime,
  useNotificationSound,
} from '../../utils/soundAlert';

export const ReceptionPortalPage: React.FC = () => {
  const { staffToken, staffUser } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);
  const { soundEnabled, toggleSound, testSound } = useNotificationSound();

  const [activeTab, setActiveTab] = useState<'stays' | 'desk_queue'>('stays');
  const [liveBanner, setLiveBanner] = useState<string | null>(null);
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
      }
      if (soundEnabled) {
        playNewRequestChime();
      }
      setLiveBanner(
        `New ${incoming.department.toUpperCase()} request — Room ${incoming.roomNumber}: ${incoming.summaryText}`
      );
      setTimeout(() => setLiveBanner(null), 6500);
    };

    const onDeleted = (payload: { requestId: string }) => {
      setDeskRequests((prev) => prev.filter((r) => r._id !== payload.requestId));
    };

    const onStayCheckedOut = () => setStayRefreshTick((n) => n + 1);
    const onHotelContentUpdated = (payload: { section?: string }) => {
      if (payload?.section === 'rooms') {
        setStayRefreshTick((n) => n + 1);
      }
    };

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, handleTicketEvent);
    socket.on(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
    socket.on(SOCKET_EVENTS.STAY_CHECKED_OUT, onStayCheckedOut);
    socket.on(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, onHotelContentUpdated);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, handleTicketEvent);
      socket.off(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
      socket.off(SOCKET_EVENTS.STAY_CHECKED_OUT, onStayCheckedOut);
      socket.off(SOCKET_EVENTS.HOTEL_CONTENT_UPDATED, onHotelContentUpdated);
    };
  }, [socket, soundEnabled]);

  const handleUpdateStatus = async (
    requestId: string,
    status: RequestStatus,
    options?: RequestStatusUpdateOptions
  ) => {
    try {
      const res = await staffApi.patch<ApiSuccessResponse<ServiceRequest>>(
        `/requests/${requestId}/status`,
        { status, ...options }
      );
      setDeskRequests((prev) =>
        prev.map((r) => (r._id === res.data.data._id ? res.data.data : r))
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleReassign = async (requestId: string, department: DepartmentCode) => {
    setError(null);
    try {
      const res = await staffApi.patch<ApiSuccessResponse<ServiceRequest>>(
        `/requests/${requestId}/reassign`,
        { department }
      );
      setDeskRequests((prev) =>
        res.data.data.department === 'reception'
          ? prev.map((r) => (r._id === res.data.data._id ? res.data.data : r))
          : prev.filter((r) => r._id !== requestId)
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to reassign request'));
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    setError(null);
    try {
      await staffApi.delete(`/requests/${requestId}`);
      setDeskRequests((prev) => prev.filter((r) => r._id !== requestId));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete request'));
    }
  };

  const openReceptionCount = deskRequests.filter(
    (r) => r.status === 'pending' || r.status === 'in_progress'
  ).length;

  return (
    <StaffShellLayout
      title="Reception Desk"
      subtitle="Check guests in to generate QR codes, or manage Reception requests."
      isSocketConnected={isConnected}
      soundEnabled={soundEnabled}
      onToggleSound={toggleSound}
      onTestSound={testSound}
      liveAlertBanner={liveBanner}
    >
      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-6 mb-6 border-b border-[#E2DACB] pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('stays')}
          className={activeTab === 'stays' ? 'btn-text-tab-active' : 'btn-text-tab'}
        >
          <QrCode className="h-4 w-4 text-[#C89B3C]" />
          Check-In & Guest QR Codes
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('desk_queue')}
          className={activeTab === 'desk_queue' ? 'btn-text-tab-active' : 'btn-text-tab'}
        >
          <ConciergeBell className="h-4 w-4 text-[#C89B3C]" />
          Reception Requests
          {openReceptionCount > 0 && (
            <span className="text-xs font-extrabold text-[#9A7018]">
              ({openReceptionCount})
            </span>
          )}
        </button>
      </div>

      {activeTab === 'stays' ? (
        <CheckInAndStaysPanel refreshTrigger={stayRefreshTick} />
      ) : deskRequests.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <p className="font-serif text-xl font-bold text-[#111111]">
            No Reception Requests
          </p>
          <p className="text-sm text-neutral-600 mt-1">
            Any general or escalated guest requests will appear here.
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
              onDelete={staffUser?.role === 'admin' ? handleDeleteRequest : undefined}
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
