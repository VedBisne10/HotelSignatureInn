import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StaffShellLayout } from '../../components/layout/StaffShellLayout';
import { StayTranscriptModal } from '../../components/notifications/StayTranscriptModal';
import {
  RequestStatusUpdateOptions,
  RequestTicketCard,
} from '../../components/requests/RequestTicketCard';
import { useAuth } from '../../context/AuthContext';
import { formatDepartmentLabel, useDepartments } from '../../hooks/useDepartments';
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

type QueueTab = 'active' | 'pending' | 'in_progress' | 'completed';

export const DepartmentDashboardPage: React.FC = () => {
  const { staffToken, staffUser } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);
  const { soundEnabled, toggleSound, testSound } = useNotificationSound();
  const { departments } = useDepartments();

  const canManageAllDepts =
    staffUser?.role === 'admin' || staffUser?.role === 'reception';

  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [tab, setTab] = useState<QueueTab>('active');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [liveBanner, setLiveBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transcriptModal, setTranscriptModal] = useState<{
    stayId: string;
    roomNumber: string;
  } | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (canManageAllDepts && deptFilter !== 'all') {
        params.set('department', deptFilter);
      }
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await staffApi.get<ApiSuccessResponse<ServiceRequest[]>>(
        `/requests${queryStr}`
      );
      setRequests(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load department requests'));
    } finally {
      setLoading(false);
    }
  }, [canManageAllDepts, deptFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (!socket) return;

    const upsert = (incoming: ServiceRequest) => {
      if (
        staffUser?.role === 'department_staff' &&
        incoming.department !== staffUser.department
      ) {
        setRequests((prev) => prev.filter((r) => r._id !== incoming._id));
        return;
      }

      setRequests((prev) => {
        const exists = prev.some((r) => r._id === incoming._id);
        return exists
          ? prev.map((r) => (r._id === incoming._id ? incoming : r))
          : [incoming, ...prev];
      });
    };

    const onCreated = (incoming: ServiceRequest) => {
      upsert(incoming);
      if (soundEnabled) {
        playNewRequestChime();
      }
      setLiveBanner(
        `New request for Room ${incoming.roomNumber}: ${incoming.summaryText}`
      );
      setTimeout(() => setLiveBanner(null), 6000);
    };

    const onDeleted = (payload: { requestId: string }) => {
      setRequests((prev) => prev.filter((r) => r._id !== payload.requestId));
    };

    const onCleared = () => {
      void loadRequests();
    };

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, upsert);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, upsert);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, upsert);
    socket.on(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
    socket.on(SOCKET_EVENTS.REQUESTS_CLEARED, onCleared);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, upsert);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, upsert);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, upsert);
      socket.off(SOCKET_EVENTS.REQUEST_DELETED, onDeleted);
      socket.off(SOCKET_EVENTS.REQUESTS_CLEARED, onCleared);
    };
  }, [socket, soundEnabled, staffUser?.role, staffUser?.department, loadRequests]);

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
      const updated = res.data.data;
      setRequests((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update ticket status'));
    }
  };

  const handleReassign = async (requestId: string, department: DepartmentCode) => {
    try {
      const res = await staffApi.patch<ApiSuccessResponse<ServiceRequest>>(
        `/requests/${requestId}/reassign`,
        { department }
      );
      const updated = res.data.data;
      setRequests((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to reassign ticket'));
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const inProgressCount = requests.filter((r) => r.status === 'in_progress').length;
  const activeCount = pendingCount + inProgressCount;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  const filteredRequests = requests.filter((r) => {
    if (tab === 'pending') return r.status === 'pending';
    if (tab === 'in_progress') return r.status === 'in_progress';
    if (tab === 'active') return r.status === 'pending' || r.status === 'in_progress';
    return r.status === 'completed';
  });

  const deptTitle = staffUser?.department
    ? `${formatDepartmentLabel(staffUser.department)} Requests`
    : 'Department Requests';

  return (
    <StaffShellLayout
      title={deptTitle}
      subtitle="Click Start when working on a room request, and Mark Completed when delivered."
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

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-[#E2DACB] pb-2">
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={tab === 'active' ? 'btn-text-tab-active' : 'btn-text-tab'}
          >
            All Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={tab === 'pending' ? 'btn-text-tab-active' : 'btn-text-tab'}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('in_progress')}
            className={tab === 'in_progress' ? 'btn-text-tab-active' : 'btn-text-tab'}
          >
            In Progress ({inProgressCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={tab === 'completed' ? 'btn-text-tab-active' : 'btn-text-tab'}
          >
            Completed ({completedCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {canManageAllDepts && (
            <select
              aria-label="Filter by department"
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
          )}

          <button
            type="button"
            onClick={() => void loadRequests()}
            className="btn-outline"
          >
            <RefreshCw className="h-4 w-4 text-[#C89B3C]" />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-600 py-14 text-center">Loading requests...</p>
      ) : filteredRequests.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <p className="font-serif text-xl font-bold text-[#111111]">No Requests Right Now</p>
          <p className="text-sm text-neutral-600 mt-1">
            New guest requests will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRequests.map((req) => (
            <RequestTicketCard
              key={req._id}
              request={req}
              onUpdateStatus={handleUpdateStatus}
              canReassign={canManageAllDepts}
              onReassign={handleReassign}
              onViewTranscript={
                canManageAllDepts
                  ? (stayId, roomNumber) => setTranscriptModal({ stayId, roomNumber })
                  : undefined
              }
              onDelete={
                staffUser?.role === 'admin'
                  ? async (requestId) => {
                      setError(null);
                      try {
                        await staffApi.delete(`/requests/${requestId}`);
                        setRequests((prev) => prev.filter((r) => r._id !== requestId));
                      } catch (err) {
                        setError(extractErrorMessage(err, 'Failed to delete request'));
                      }
                    }
                  : undefined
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
