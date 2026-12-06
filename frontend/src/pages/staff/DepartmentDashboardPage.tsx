import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, RefreshCw } from 'lucide-react';
import { StaffShellLayout } from '../../components/layout/StaffShellLayout';
import { StayTranscriptModal } from '../../components/notifications/StayTranscriptModal';
import { RequestTicketCard } from '../../components/requests/RequestTicketCard';
import { useAuth } from '../../context/AuthContext';
import { SOCKET_EVENTS, useRealtimeSocket } from '../../hooks/useRealtimeSocket';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ALL_DEPARTMENTS,
  ApiSuccessResponse,
  DepartmentCode,
  RequestStatus,
  ServiceRequest,
} from '../../types';
import { playNewRequestChime } from '../../utils/soundAlert';

type QueueTab = 'active' | 'pending' | 'in_progress' | 'completed';

export const DepartmentDashboardPage: React.FC = () => {
  const { staffToken, staffUser } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);

  const canManageAllDepts =
    staffUser?.role === 'admin' || staffUser?.role === 'reception';

  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [tab, setTab] = useState<QueueTab>('active');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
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
        `New ${incoming.department} request for Room ${incoming.roomNumber}: ${incoming.summaryText}`
      );
      setTimeout(() => setLiveBanner(null), 6000);
    };

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, upsert);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, upsert);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, upsert);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, upsert);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, upsert);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, upsert);
    };
  }, [socket, soundEnabled, staffUser?.role, staffUser?.department]);

  const handleUpdateStatus = async (requestId: string, status: RequestStatus) => {
    try {
      const res = await staffApi.patch<ApiSuccessResponse<ServiceRequest>>(
        `/requests/${requestId}/status`,
        { status }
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

  const filteredRequests = requests.filter((r) => {
    if (tab === 'active') return r.status === 'pending' || r.status === 'in_progress';
    return r.status === tab;
  });

  const deptTitle = staffUser?.department
    ? `${staffUser.department.charAt(0).toUpperCase() + staffUser.department.slice(1)} Service Desk`
    : 'Department Service Queues';

  return (
    <StaffShellLayout
      title={deptTitle}
      subtitle="Live guest requests routed by the AI Concierge — completing a request automatically sends a polite message in the guest's preferred language."
      isSocketConnected={isConnected}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((v) => !v)}
    >
      {liveBanner && (
        <div className="mb-5 rounded-2xl border border-champagne-200 bg-champagne-50 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-stone-800 shadow-sm">
          <BellRing className="h-4 w-4 text-champagne-600 shrink-0 animate-bounce" />
          <span>{liveBanner}</span>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 text-xs shadow-sm">
          {(
            [
              { id: 'active', label: 'Active Queue' },
              { id: 'pending', label: 'Pending' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
            ] as { id: QueueTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 font-semibold transition ${
                tab === t.id
                  ? 'bg-espresso-900 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {canManageAllDepts && (
            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 shadow-sm focus:border-champagne-500 focus:outline-none"
            >
              <option value="all">All Departments</option>
              {ALL_DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void loadRequests()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 shadow-sm"
          >
            <RefreshCw className="h-3.5 w-3.5 text-champagne-600" />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-stone-500 py-14 text-center">Loading service queue...</p>
      ) : filteredRequests.length === 0 ? (
        <div className="rounded-3xl border border-stone-200/90 bg-white p-14 text-center shadow-luxury">
          <p className="font-serif text-lg font-semibold text-stone-800">All Caught Up</p>
          <p className="text-xs text-stone-500 mt-1">
            Incoming guest requests will appear here automatically with a gentle chime.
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
