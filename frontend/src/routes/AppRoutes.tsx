import React, { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ConciergeBell,
  LockKeyhole,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminPortalPage } from '../pages/admin/AdminPortalPage';
import { StaffLoginPage } from '../pages/auth/StaffLoginPage';
import { GuestPortalPage } from '../pages/guest/GuestPortalPage';
import { ReceptionPortalPage } from '../pages/reception/ReceptionPortalPage';
import { DepartmentDashboardPage } from '../pages/staff/DepartmentDashboardPage';
import { publicApi } from '../services/api';
import { ApiSuccessResponse, HealthDiagnostics, StaffUser } from '../types';

const ProtectedStaffRoute: React.FC<{
  allowedRoles: StaffUser['role'][];
  children: React.ReactElement;
}> = ({ allowedRoles, children }) => {
  const { staffToken, staffUser } = useAuth();

  if (!staffToken || !staffUser) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(staffUser.role)) {
    const fallbackPath =
      staffUser.role === 'reception' ? '/reception' : '/department';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
};

const SystemLandingPage: React.FC = () => {
  const { staffUser } = useAuth();
  const [health, setHealth] = useState<HealthDiagnostics | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    publicApi
      .get<ApiSuccessResponse<HealthDiagnostics>>('/health')
      .then((res) => setHealth(res.data.data))
      .catch(() => setHealthError(true));
  }, []);

  const staffHomeRoute =
    staffUser?.role === 'admin'
      ? '/admin'
      : staffUser?.role === 'reception'
      ? '/reception'
      : staffUser
      ? '/department'
      : '/login';

  return (
    <div className="min-h-screen bg-gradient-to-b from-ivory-50 via-ivory-100 to-ivory-200/60 text-stone-800 flex flex-col justify-between p-6 md:p-12">
      <header className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-stone-200/90 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-champagne-600">
              Signature Hospitality Suite
            </div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-stone-900">
              Hotel Signature Inn
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Concierge & Routing Active
          </span>

          <Link
            to={staffHomeRoute}
            className="inline-flex items-center gap-2 rounded-xl bg-espresso-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-espresso-800 shadow-sm transition"
          >
            <LockKeyhole className="h-3.5 w-3.5 text-champagne-200" />
            {staffUser ? `Enter ${staffUser.role.replace('_', ' ')} Suite` : 'Staff Login / Register'}
          </Link>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto my-12 space-y-10">
        <div className="max-w-2xl space-y-3">
          <span className="inline-block rounded-full border border-champagne-200 bg-champagne-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-champagne-700">
            QR-Powered Guest Experience
          </span>
          <h2 className="font-serif text-3xl md:text-4xl font-semibold text-stone-900 leading-tight">
            Effortless multilingual guest care, routed silently to every department.
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Each arriving guest receives a bespoke QR welcome pass for instant in-room dining,
            housekeeping, maintenance, and concierge service—reducing Front Desk call volume while
            elevating hospitality speed.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury flex flex-col justify-between hover:border-champagne-200 transition">
            <div>
              <div className="h-10 w-10 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 mb-4">
                <MessageSquare className="h-5 w-5" />
              </div>
              <h3 className="font-serif font-semibold text-lg text-stone-900 mb-1.5">
                Guest QR Concierge
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                Guests scan their personal stay QR pass, verify Room Number + Last Name, and chat in
                any language for hotel details or room service.
              </p>
            </div>
            <span className="text-[11px] font-mono font-medium text-champagne-700">
              /chat/:qrToken
            </span>
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury flex flex-col justify-between hover:border-champagne-200 transition">
            <div>
              <div className="h-10 w-10 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 mb-4">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="font-serif font-semibold text-lg text-stone-900 mb-1.5">
                Department Desks
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                Real-time Socket.IO service queues with gentle chime alerts for Housekeeping,
                Restaurant, Maintenance, and Concierge teams.
              </p>
            </div>
            <Link
              to="/department"
              className="text-xs font-semibold text-espresso-900 hover:text-champagne-700"
            >
              Open Department Desk →
            </Link>
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury flex flex-col justify-between hover:border-champagne-200 transition">
            <div>
              <div className="h-10 w-10 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 mb-4">
                <ConciergeBell className="h-5 w-5" />
              </div>
              <h3 className="font-serif font-semibold text-lg text-stone-900 mb-1.5">
                Front Desk & QR
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                Multi-guest check-in, printable welcome QR cards, instant check-out revocation, and
                escalated guest inquiry assistance.
              </p>
            </div>
            <Link
              to="/reception"
              className="text-xs font-semibold text-espresso-900 hover:text-champagne-700"
            >
              Open Reception Suite →
            </Link>
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury flex flex-col justify-between hover:border-champagne-200 transition">
            <div>
              <div className="h-10 w-10 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="font-serif font-semibold text-lg text-stone-900 mb-1.5">
                Admin Suite
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed mb-4">
                Property-wide analytics & ticket reassignment, AI Knowledge Base & Dining Menu
                curation, routing sandbox, and Staff RBAC.
              </p>
            </div>
            <Link
              to="/admin"
              className="text-xs font-semibold text-espresso-900 hover:text-champagne-700"
            >
              Open Admin Suite →
            </Link>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto border-t border-stone-200/90 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500">
        <div>
          System Status:{' '}
          {health ? (
            <span className="font-semibold text-emerald-700">
              Online (MongoDB: {health.database} • AI: {health.aiModel})
            </span>
          ) : healthError ? (
            <span className="font-semibold text-amber-700">
              Backend Offline (run `npm run dev` in backend/)
            </span>
          ) : (
            <span>Checking...</span>
          )}
        </div>
        <div>Hotel Signature Inn • Hospitality Concierge & Operations Platform</div>
      </footer>
    </div>
  );
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<SystemLandingPage />} />
      <Route path="/chat/:qrToken" element={<GuestPortalPage />} />
      <Route path="/login" element={<StaffLoginPage />} />
      <Route
        path="/department"
        element={
          <ProtectedStaffRoute allowedRoles={['admin', 'reception', 'department_staff']}>
            <DepartmentDashboardPage />
          </ProtectedStaffRoute>
        }
      />
      <Route
        path="/reception"
        element={
          <ProtectedStaffRoute allowedRoles={['admin', 'reception']}>
            <ReceptionPortalPage />
          </ProtectedStaffRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedStaffRoute allowedRoles={['admin']}>
            <AdminPortalPage />
          </ProtectedStaffRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
