import React from 'react';
import { DepartmentCode, RequestPriority, RequestStatus } from '../../types';

export const RequestStatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => {
  const styles: Record<RequestStatus, string> = {
    pending: 'bg-[#FBF5E6] text-[#8A6212] border-[#DFC484]',
    in_progress: 'bg-neutral-900 text-[#F5D061] border-neutral-900',
    completed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    reassigned: 'bg-amber-100 text-amber-900 border-amber-300',
    cancelled: 'bg-neutral-200 text-neutral-700 border-neutral-300',
  };

  const labels: Record<RequestStatus, string> = {
    pending: 'Pending',
    in_progress: 'In Progress',
    completed: 'Completed',
    reassigned: 'Reassigned',
    cancelled: 'Cancelled',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
};

export const DepartmentBadge: React.FC<{ department: DepartmentCode }> = ({ department }) => {
  const labels: Record<DepartmentCode, string> = {
    housekeeping: 'Housekeeping',
    restaurant: 'Restaurant',
    maintenance: 'Maintenance',
    concierge: 'Concierge',
    reception: 'Reception',
  };

  return (
    <span className="inline-flex items-center rounded-md border border-[#DFC484] bg-[#FBF5E6] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
      {labels[department]}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: RequestPriority }> = ({ priority }) => {
  if (priority === 'normal' || priority === 'low') return null;

  return (
    <span className="inline-flex items-center rounded-md border border-red-300 bg-red-100 px-2 py-0.5 text-[11px] font-bold uppercase text-red-800">
      {priority}
    </span>
  );
};
