import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  QrCode,
  Users,
} from 'lucide-react';
import { CheckInAndStaysPanel } from '../../components/forms/CheckInAndStaysPanel';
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
  OperationsOverview,
  RequestStatus,
  ServiceRequest,
} from '../../types';
import { playNewRequestChime } from '../../utils/soundAlert';
import { KnowledgeAndMenuTab } from './KnowledgeAndMenuTab';
import { StaffAndRoomsTab } from './StaffAndRoomsTab';

type AdminTab = 'monitor' | 'stays' | 'knowledge' | 'staff_rooms';

export const AdminPortalPage: React.FC = () => {
  const { staffToken } = useAuth();
  const { socket, isConnected } = useRealtimeSocket(staffToken);

  const [tab, setTab] = useState<AdminTab>('monitor');
  const [soundEnabled, setSoundEnabled] = useState(true);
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
      void staffApi
        .get<ApiSuccessResponse<OperationsOverview>>('/analytics/overview')
        .then((res) => setOverview(res.data.data))
        .catch(() => undefined);
    };

    const onCreated = (incoming: ServiceRequest) => {
      if (soundEnabled) playNewRequestChime();
      refreshOnRealtime(incoming);
    };

    socket.on(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
    socket.on(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, refreshOnRealtime);
    socket.on(SOCKET_EVENTS.REQUEST_COMPLETED, refreshOnRealtime);
    socket.on(SOCKET_EVENTS.REQUEST_REASSIGNED, refreshOnRealtime);

    return () => {
      socket.off(SOCKET_EVENTS.REQUEST_CREATED, onCreated);
      socket.off(SOCKET_EVENTS.REQUEST_STATUS_UPDATED, refreshOnRealtime);
      socket.off(SOCKET_EVENTS.REQUEST_COMPLETED, refreshOnRealtime);
      socket.off(SOCKET_EVENTS.REQUEST_REASSIGNED, refreshOnRealtime);
    };
  }, [socket, soundEnabled, deptFilter]);

  const handleUpdateStatus = async (requestId: string, status: RequestStatus) => {
    try {
      await staffApi.patch(`/requests/${requestId}/status`, { status });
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

  return (
    <StaffShellLayout
      title="Executive Operations & Admin Suite"
      subtitle="Oversee live cross-department service delivery, manage guest QR check-ins, curate the AI Knowledge Base & Dining Menu, and administer staff RBAC."
      isSocketConnected={isConnected}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((v) => !v)}
    >
      {error && (
        <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Primary Admin Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-sm mb-6">
        {(
          [
            { id: 'monitor', label: 'Live Monitor & Analytics', icon: Activity },
            { id: 'stays', label: 'Check-In & Guest QRs', icon: QrCode },
            { id: 'knowledge', label: 'Hotel Guide & Dining Menu', icon: BookOpen },
            { id: 'staff_rooms', label: 'Staff RBAC & Suites', icon: Users },
          ] as { id: AdminTab; label: string; icon: React.ElementType }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-espresso-900 text-white shadow-sm'
                  : 'text-stone-600 hover:bg-ivory-100 hover:text-stone-900'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-champagne-200' : 'text-champagne-600'}`} />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'monitor' && (
        <div className="space-y-6">
          {overview && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury">
                <div className="text-xs font-medium text-stone-500">In-House Stays</div>
                <div className="font-serif text-3xl font-semibold text-champagne-600 mt-1">
                  {overview.activeStaysCount}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury">
                <div className="text-xs font-medium text-stone-500">Pending Requests</div>
                <div className="font-serif text-3xl font-semibold text-amber-700 mt-1">
                  {overview.requestsByStatus.pending}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury">
                <div className="text-xs font-medium text-stone-500">In Progress</div>
                <div className="font-serif text-3xl font-semibold text-sky-700 mt-1">
                  {overview.requestsByStatus.in_progress}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury">
                <div className="text-xs font-medium text-stone-500">Completed</div>
                <div className="font-serif text-3xl font-semibold text-emerald-700 mt-1">
                  {overview.requestsByStatus.completed}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury">
                <div className="text-xs font-medium text-stone-500">Desk Escalations</div>
                <div className="font-serif text-3xl font-semibold text-rose-700 mt-1">
                  {overview.receptionFallbackOpenCount}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-lg font-semibold text-stone-900">
              All-Department Live Service Stream
            </h2>
            <select
              aria-label="Filter department"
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
          </div>

          {requests.length === 0 ? (
            <div className="rounded-3xl border border-stone-200/90 bg-white p-12 text-center shadow-luxury text-xs text-stone-500">
              No service requests recorded yet.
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
