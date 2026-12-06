import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquareText,
  Play,
} from 'lucide-react';
import { ALL_DEPARTMENTS, DepartmentCode, RequestStatus, ServiceRequest } from '../../types';
import { DepartmentBadge, PriorityBadge, RequestStatusBadge } from '../common/StatusBadge';

interface RequestTicketCardProps {
  request: ServiceRequest;
  onUpdateStatus: (requestId: string, status: RequestStatus) => Promise<void>;
  canReassign?: boolean;
  onReassign?: (requestId: string, targetDepartment: DepartmentCode) => Promise<void>;
  onViewTranscript?: (stayId: string, roomNumber: string) => void;
}

export const RequestTicketCard: React.FC<RequestTicketCardProps> = ({
  request,
  onUpdateStatus,
  canReassign = false,
  onReassign,
  onViewTranscript,
}) => {
  const [busy, setBusy] = useState(false);
  const [targetDept, setTargetDept] = useState<DepartmentCode>(request.department);

  const handleStatusClick = async (nextStatus: RequestStatus) => {
    setBusy(true);
    try {
      await onUpdateStatus(request._id, nextStatus);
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

  const showOriginalText =
    request.originalGuestText &&
    request.originalGuestText.trim().toLowerCase() !== request.summaryText.trim().toLowerCase();

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-luxury flex flex-col justify-between gap-4 hover:border-champagne-200 transition">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-champagne-50 border border-champagne-200 px-2.5 py-1 text-xs font-bold text-champagne-700">
              Room {request.roomNumber}
            </span>
            <DepartmentBadge department={request.department} />
            <RequestStatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
            {request.isFallbackToReception && (
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                <AlertTriangle className="h-3 w-3" />
                Escalated to Desk
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono text-stone-400">{request.ticketNumber}</span>
        </div>

        <p className="text-sm font-semibold text-stone-800 leading-relaxed">
          {request.summaryText}
        </p>

        {showOriginalText && (
          <div className="mt-3 rounded-xl bg-ivory-100 border border-stone-200/80 px-3.5 py-2.5 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1 font-semibold text-stone-700 mr-1.5">
              <Globe className="h-3.5 w-3.5 text-champagne-600" />
              Guest ({(request.detectedLanguage || 'en').toUpperCase()}):
            </span>
            “{request.originalGuestText}”
          </div>
        )}

        {request.completionAiMessage && request.status === 'completed' && (
          <div className="mt-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 px-3.5 py-2.5 text-xs text-emerald-800">
            <span className="font-semibold">AI Confirmation Sent: </span>
            {request.completionAiMessage}
          </div>
        )}
      </div>

      <div className="border-t border-stone-100 pt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-stone-500">
          <span className="font-medium text-stone-700">{request.guestName}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(request.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onViewTranscript && (
            <button
              type="button"
              onClick={() => onViewTranscript(request.stayId, request.roomNumber)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-ivory-100 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200/60 transition"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-champagne-600" />
              Chat Log
            </button>
          )}

          {canReassign && onReassign && request.status !== 'completed' && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-ivory-100 px-2.5 py-1">
              <ArrowRightLeft className="h-3 w-3 text-stone-500" />
              <select
                aria-label="Reassign department"
                disabled={busy}
                value={targetDept}
                onChange={(e) => void handleReassignChange(e.target.value as DepartmentCode)}
                className="bg-transparent text-xs font-medium text-stone-700 focus:outline-none"
              >
                {ALL_DEPARTMENTS.map((dept) => (
                  <option key={dept.code} value={dept.code} className="bg-white text-stone-800">
                    Route → {dept.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {request.status === 'pending' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStatusClick('in_progress')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 transition"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-espresso-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-champagne-200" />
              Complete & Notify Guest
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
