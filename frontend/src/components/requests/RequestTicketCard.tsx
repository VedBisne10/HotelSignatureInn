import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquareText,
  Play,
  Timer,
  Trash2,
} from 'lucide-react';
import { useDepartments } from '../../hooks/useDepartments';
import { DepartmentCode, RequestStatus, ServiceRequest } from '../../types';
import { DepartmentBadge, PriorityBadge, RequestStatusBadge } from '../common/StatusBadge';

export interface RequestStatusUpdateOptions {
  etaMinutes?: number;
  staffNote?: string;
}

interface RequestTicketCardProps {
  request: ServiceRequest;
  onUpdateStatus: (
    requestId: string,
    status: RequestStatus,
    options?: RequestStatusUpdateOptions
  ) => Promise<void>;
  canReassign?: boolean;
  onReassign?: (requestId: string, targetDepartment: DepartmentCode) => Promise<void>;
  onViewTranscript?: (stayId: string, roomNumber: string) => void;
  onDelete?: (requestId: string) => Promise<void>;
}

const ETA_QUICK_OPTIONS = [5, 10, 15, 20] as const;

export const RequestTicketCard: React.FC<RequestTicketCardProps> = ({
  request,
  onUpdateStatus,
  canReassign = false,
  onReassign,
  onViewTranscript,
  onDelete,
}) => {
  const { departments } = useDepartments();
  const [busy, setBusy] = useState(false);
  const [targetDept, setTargetDept] = useState<DepartmentCode>(request.department);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [staffNoteDraft, setStaffNoteDraft] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (request.status === 'completed' || request.status === 'cancelled') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [request.status]);

  const createdMs = new Date(request.createdAt).getTime();
  const endMs =
    request.status === 'completed' && request.completedAt
      ? new Date(request.completedAt).getTime()
      : nowMs;
  const elapsedMins = Math.max(0, Math.floor((endMs - createdMs) / 60000));

  const isActive = request.status === 'pending' || request.status === 'in_progress';
  const slaLevel: 'normal' | 'warning' | 'urgent' =
    !isActive || elapsedMins < 10
      ? 'normal'
      : elapsedMins < 20
      ? 'warning'
      : 'urgent';

  const waitLabel =
    request.status === 'completed'
      ? `Done in ${elapsedMins < 1 ? '<1' : elapsedMins}m`
      : `Waiting ${elapsedMins < 1 ? '<1' : elapsedMins}m`;

  const handleStatusClick = async (
    nextStatus: RequestStatus,
    etaMinutes?: number
  ) => {
    setBusy(true);
    try {
      const trimmedNote = staffNoteDraft.trim();
      await onUpdateStatus(request._id, nextStatus, {
        ...(etaMinutes ? { etaMinutes } : {}),
        ...(trimmedNote ? { staffNote: trimmedNote } : {}),
      });
      setStaffNoteDraft('');
      setShowNoteInput(false);
    } finally {
      setBusy(false);
    }
  };

  const handleReassignChange = async (newDept: DepartmentCode) => {
    setTargetDept(newDept);
    if (!onReassign || newDept === request.department) return;
    setBusy(true);
    try {
      await onReassign(request._id, newDept);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!onDelete) return;
    setBusy(true);
    try {
      await onDelete(request._id);
    } finally {
      setBusy(false);
    }
  };

  const showOriginalText =
    request.originalGuestText &&
    request.originalGuestText.trim().toLowerCase() !== request.summaryText.trim().toLowerCase();

  return (
    <div
      className={`card-surface card-3d-hover animate-fade-up-3d p-5 flex flex-col justify-between gap-4 border-l-4 ${
        slaLevel === 'urgent'
          ? 'border-l-red-600'
          : slaLevel === 'warning'
          ? 'border-l-amber-500'
          : 'border-l-[#C89B3C]'
      } ${request.status === 'pending' ? 'animate-gold-pulse' : ''}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-[#111111] px-3 py-1 text-xs font-bold text-[#F5D061] shadow-sm">
              Room {request.roomNumber}
            </span>
            <DepartmentBadge department={request.department} />
            <RequestStatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                slaLevel === 'urgent'
                  ? 'bg-red-50 border-red-300 text-red-700'
                  : slaLevel === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-[#F9F6F0] border-[#E2DACB] text-neutral-600'
              }`}
              title={
                slaLevel === 'urgent'
                  ? 'Waiting 20+ minutes — urgent attention'
                  : slaLevel === 'warning'
                  ? 'Waiting 10+ minutes'
                  : 'Elapsed time'
              }
            >
              {slaLevel === 'urgent' ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <Timer className="h-3 w-3" />
              )}
              {waitLabel}
              {slaLevel === 'urgent' && ' • SLA'}
            </span>

            <span className="text-xs font-semibold text-neutral-500 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {new Date(request.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            {onDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteClick()}
                title="Delete this single chat request"
                aria-label="Delete single chat request"
                className="btn-danger !py-1 !px-2.5 !text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Chat
              </button>
            )}
          </div>
        </div>

        <p className="text-base font-bold text-[#111111] leading-snug">
          {request.summaryText}
        </p>
        <p className="text-xs text-neutral-600 mt-1">Guest: {request.guestName}</p>

        {(request.etaMinutes || request.staffNote) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            {request.etaMinutes && (
              <span className="rounded-full bg-[#FBF5E6] border border-[#DFC484] px-2.5 py-0.5 font-bold text-[#9A7018]">
                ETA ~{request.etaMinutes} min
              </span>
            )}
            {request.staffNote && (
              <span className="text-neutral-700 italic">
                Note: “{request.staffNote}”
              </span>
            )}
          </div>
        )}

        {showOriginalText && (
          <div className="mt-3 rounded-xl bg-[#F9F6F0] border border-[#E2DACB] px-3.5 py-2 text-xs text-neutral-700">
            <span className="inline-flex items-center gap-1 font-bold text-[#111111] mr-1.5">
              <Globe className="h-3.5 w-3.5 text-[#C89B3C]" />
              Original ({(request.detectedLanguage || 'en').toUpperCase()}):
            </span>
            “{request.originalGuestText}”
          </div>
        )}
      </div>

      {/* Quick ETA Chips & Optional Staff Note when Pending */}
      {request.status === 'pending' && (
        <div className="rounded-xl border border-[#E2DACB] bg-[#FBF5E6]/70 px-3 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#9A7018] mr-1">
                Quick Start ETA:
              </span>
              {ETA_QUICK_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStatusClick('in_progress', mins)}
                  className="rounded-lg border border-[#DFC484] bg-white px-2.5 py-1 text-[11px] font-bold text-[#111111] hover:bg-[#111111] hover:text-[#F5D061] transition"
                >
                  {mins}m
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowNoteInput((v) => !v)}
              className="text-[11px] font-bold text-[#9A7018] hover:underline"
            >
              {showNoteInput ? 'Hide Note' : '+ Add Note'}
            </button>
          </div>

          {showNoteInput && (
            <input
              type="text"
              maxLength={240}
              value={staffNoteDraft}
              onChange={(e) => setStaffNoteDraft(e.target.value)}
              placeholder="Optional note for guest (e.g. Chef is preparing fresh now)"
              className="input-field !bg-white !py-1.5 !px-2.5 !text-xs"
            />
          )}
        </div>
      )}

      <div className="border-t border-[#E2DACB] pt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onViewTranscript && (
            <button
              type="button"
              onClick={() => onViewTranscript(request.stayId, request.roomNumber)}
              className="btn-outline !py-1.5 !px-3 !text-xs"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-[#C89B3C]" />
              View Chat
            </button>
          )}

          {canReassign && onReassign && request.status !== 'completed' && (
            <select
              aria-label="Move to department"
              disabled={busy}
              value={targetDept}
              onChange={(e) => void handleReassignChange(e.target.value as DepartmentCode)}
              className="input-field !w-auto !py-1.5 !px-2.5 !text-xs font-semibold"
            >
              {departments.map((dept) => (
                <option key={dept.code} value={dept.code}>
                  Move → {dept.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {request.status === 'pending' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStatusClick('in_progress')}
              className="btn-outline !text-xs !text-[#9A7018]"
            >
              <Play className="h-3.5 w-3.5" />
              Start
            </button>
          )}

          {(request.status === 'pending' || request.status === 'in_progress') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStatusClick('completed')}
              className="btn-outline !text-xs !text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Mark Completed
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
