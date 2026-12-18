import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Trash2,
  Users,
} from 'lucide-react';
import { Tilt3DCard } from '../../components/common/Tilt3DCard';
import { CheckInAndStaysPanel } from '../../components/forms/CheckInAndStaysPanel';
import { StaffShellLayout } from '../../components/layout/StaffShellLayout';
import { StayTranscriptModal } from '../../components/notifications/StayTranscriptModal';
import {
  RequestStatusUpdateOptions,
  RequestTicketCard,
} from '../../components/requests/RequestTicketCard';
import { useAuth } from '../../context/AuthContext';
import { useDepartments } from '../../hooks/useDepartments';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  OperationsOverview,
  RequestStatus,
  ServiceRequest,
} from '../../types';
import {
  playNewRequestChime,
  useNotificationSound,
} from '../../utils/soundAlert';
import { KnowledgeAndMenuTab } from './KnowledgeAndMenuTab';
import { StaffAndRoomsTab } from './StaffAndRoomsTab';

type AdminTab = 'monitor' | 'stays' | 'knowledge' | 'staff_rooms';

export const AdminPortalPage: React.FC = () => {
  const { staffToken } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);
  const { soundEnabled, toggleSound, testSound } = useNotificationSound();
  const { departments } = useDepartments();

  const [tab, setTab] = useState<AdminTab>('monitor');
  const [liveBanner, setLiveBanner] = useState<string | null>(null);
  const [overview, setOverview] = useState<OperationsOverview | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [transcriptModal, setTranscriptModal] = useState<{
    stayId: string;
    roomNumber: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMonitorData = useCallback(async () => {
    try {
      const deptQuery = deptFilter !== 'all' ? `?department=${deptFilter}` : '';
      const [overviewRes, reqRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<OperationsOverview>>('/analytics/overview'),
        staffApi.get<ApiSuccessResponse<ServiceRequest[]>>(`/requests${deptQuery}`),
      ]);
      setOverview(overviewRes.data.data);
      setRequests(reqRes.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load Admin overview'));
    }
  }, [deptFilter]);

  useEffect(() => {
    void loadMonitorData();
  }, [loadMonitorData]);

  useEffect(() => {
    if (!socket) return;

    const refreshOverview = () => {
      void staffApi
        .get<ApiSuccessResponse<OperationsOverview>>('/analytics/overview')
        .then((res) => setOverview(res.data.data))
        .catch(() => undefined);
    };

    const refreshOnRealtime = (incoming: ServiceRequest) => {
      setRequests((prev) => {
        if (deptFilter !== 'all' && incoming.department !== deptFilter) {
          return prev.filter((r) => r._id !== incoming._id);
        }
        const exists = prev.some((r) => r._id === incoming._id);
        return exists
          ? prev.map((r) => (r._id === incoming._id ? incoming : r))
          : [incoming, ...prev];
      });
      refreshOverview();
    };

    const onCreated = (incoming: ServiceRequest) => {
      if (soundEnabled) playNewRequestChime();
      setLiveBanner(
        `New ${incoming.department.toUpperCase()} request — Room ${incoming.roomNumber}: ${incoming.summaryText}`
      );
      setTimeout(() => setLiveBanner(null), 6500);
      refreshOnRealtime(incoming);
    };

    const onDeleted = (payload: { requestId: string }) => {
      setRequests((prev) => prev.filter((r) => r._id !== payload.requestId));
      refreshOverview();
    };

    const onCleared = () => {
      void loadMonitorData();
    };

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, refreshOnRealtime);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, refreshOnRealtime);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, refreshOnRealtime);
    socket.on(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
    socket.on(SOCKET_EVENTS.REQUESTS_CLEARED, onCleared);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, refreshOnRealtime);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, refreshOnRealtime);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, refreshOnRealtime);
      socket.off(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
      socket.off(SOCKET_EVENTS.REQUESTS_CLEARED, onCleared);
    };
  }, [socket, soundEnabled, deptFilter, loadMonitorData]);

  const handleUpdateStatus = async (
    requestId: string,
    status: RequestStatus,
    options?: RequestStatusUpdateOptions
  ) => {
    try {
      await staffApi.patch(`/requests/${requestId}/status`, { status, ...options });
      await loadMonitorData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Status update failed'));
    }
  };

  const handleReassign = async (requestId: string, department: DepartmentCode) => {
    try {
      await staffApi.patch(`/requests/${requestId}/reassign`, { department });
      await loadMonitorData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Reassignment failed'));
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    setError(null);
    try {
      await staffApi.delete(`/requests/${requestId}`);
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
      await loadMonitorData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete request'));
    }
  };

  const handleBulkClear = async (scope: 'completed' | 'all') => {
    const label =
      scope === 'all'
        ? 'Delete ALL chat requests from this list? This cannot be undone.'
        : 'Clear all completed requests from the page?';
    if (!window.confirm(label)) return;

    setError(null);
    try {
      const params = new URLSearchParams({ scope });
      if (deptFilter !== 'all') {
        params.set('department', deptFilter);
      }
      await staffApi.delete(`/requests/clear?${params.toString()}`);
      await loadMonitorData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to clear requests'));
    }
  };

  const hasCompleted = requests.some(
    (r) => r.status === 'completed' || r.status === 'cancelled'
  );

  return (
    <StaffShellLayout
      title="Admin Dashboard"
      subtitle="Manage all room requests, guest check-ins & QR codes, restaurant menu, and staff accounts."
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

      {/* Boxless Text Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-6 mb-6 border-b border-[#E2DACB] pb-1">
        {(
          [
            { id: 'monitor', label: 'All Requests', icon: ClipboardList },
            { id: 'knowledge', label: 'Menu, Timings & About', icon: BookOpen },
            { id: 'staff_rooms', label: 'Departments, Staff & Rooms', icon: Users },
          ] as { id: AdminTab; label: string; icon: React.ElementType }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={active ? 'btn-text-tab-active' : 'btn-text-tab'}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#C89B3C]' : 'text-[#9A7018]'}`} />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'monitor' && (
        <div className="space-y-6">
          {overview && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 stage-3d">
              <Tilt3DCard maxTiltDeg={8} liftPx={5} className="card-surface p-5 border-t-4 border-t-[#C89B3C] animate-fade-up-3d stagger-1">
                <div className="text-xs font-bold text-neutral-600">Checked-In Rooms</div>
                <div className="font-serif text-3xl font-bold text-[#111111] mt-1 depth-z-10">
                  {overview.activeStaysCount}
                </div>
              </Tilt3DCard>
              <Tilt3DCard maxTiltDeg={8} liftPx={5} className="card-surface p-5 border-t-4 border-t-[#111111] animate-fade-up-3d stagger-2">
                <div className="text-xs font-bold text-neutral-600">Pending Requests</div>
                <div className="font-serif text-3xl font-bold text-[#9A7018] mt-1 depth-z-10">
                  {overview.requestsByStatus.pending}
                </div>
              </Tilt3DCard>
              <Tilt3DCard maxTiltDeg={8} liftPx={5} className="card-surface p-5 border-t-4 border-t-[#C89B3C] animate-fade-up-3d stagger-3">
                <div className="text-xs font-bold text-neutral-600">In Progress</div>
                <div className="font-serif text-3xl font-bold text-[#111111] mt-1 depth-z-10">
                  {overview.requestsByStatus.in_progress}
                </div>
              </Tilt3DCard>
              <Tilt3DCard maxTiltDeg={8} liftPx={5} className="card-surface p-5 border-t-4 border-t-[#111111] animate-fade-up-3d stagger-4">
                <div className="text-xs font-bold text-neutral-600">Completed</div>
                <div className="font-serif text-3xl font-bold text-emerald-700 mt-1 depth-z-10">
                  {overview.requestsByStatus.completed}
                </div>
              </Tilt3DCard>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-bold text-[#111111]">
              Live Service & Chat Requests
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="input-field !w-auto font-semibold"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>

              {hasCompleted && (
                <button
                  type="button"
                  onClick={() => void handleBulkClear('completed')}
                  className="btn-outline !py-2 !px-3.5 !text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 text-[#9A7018]" />
                  Clear Completed
                </button>
              )}

              {requests.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleBulkClear('all')}
                  className="btn-danger !py-2 !px-3.5 !text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All Chats
                </button>
              )}
            </div>
          </div>

          {requests.length === 0 ? (
            <div className="card-surface p-12 text-center text-sm text-neutral-600">
              No service or chat requests right now.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {requests.map((req) => (
                <RequestTicketCard
                  key={req._id}
                  request={req}
                  onUpdateStatus={handleUpdateStatus}
                  canReassign
                  onReassign={handleReassign}
                  onViewTranscript={(stayId, roomNumber) =>
                    setTranscriptModal({ stayId, roomNumber })
                  }
                  onDelete={handleDeleteRequest}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'stays' && <CheckInAndStaysPanel />}
      {tab === 'knowledge' && <KnowledgeAndMenuTab />}
      {tab === 'staff_rooms' && <StaffAndRoomsTab />}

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
