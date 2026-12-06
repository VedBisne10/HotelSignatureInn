import React from 'react';
import { DepartmentCode, RequestPriority, RequestStatus } from '../../types';

export const RequestStatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => {
  const styles: Record<RequestStatus, string> = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200/90',
    in_progress: 'bg-sky-50 text-sky-800 border-sky-200/90',
    completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    reassigned: 'bg-purple-50 text-purple-800 border-purple-200/90',
    cancelled: 'bg-stone-100 text-stone-500 border-stone-200',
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
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
};

export const DepartmentBadge: React.FC<{ department: DepartmentCode }> = ({ department }) => {
  const styles: Record<DepartmentCode, string> = {
    housekeeping: 'bg-teal-50/90 text-teal-800 border-teal-200/80',
    restaurant: 'bg-orange-50/90 text-orange-800 border-orange-200/80',
    maintenance: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/80',
    concierge: 'bg-rose-50/90 text-rose-800 border-rose-200/80',
    reception: 'bg-champagne-50 text-champagne-700 border-champagne-200',
  };

  const labels: Record<DepartmentCode, string> = {
    housekeeping: 'Housekeeping',
    restaurant: 'Restaurant',
    maintenance: 'Maintenance',
    concierge: 'Concierge',
    reception: 'Reception',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${styles[department]}`}
    >
      {labels[department]}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: RequestPriority }> = ({ priority }) => {
  if (priority === 'normal' || priority === 'low') return null;

  const style =
    priority === 'urgent'
      ? 'bg-rose-100 text-rose-800 border-rose-300'
      : 'bg-amber-100 text-amber-900 border-amber-300';

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${style}`}
    >
      {priority}
    </span>
  );
};
