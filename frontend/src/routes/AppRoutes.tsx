import React from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  ConciergeBell,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminPortalPage } from '../pages/admin/AdminPortalPage';
import { StaffLoginPage } from '../pages/auth/StaffLoginPage';
import { GuestPortalPage } from '../pages/guest/GuestPortalPage';
import { ReceptionPortalPage } from '../pages/reception/ReceptionPortalPage';
import { DepartmentDashboardPage } from '../pages/staff/DepartmentDashboardPage';
import { StaffUser } from '../types';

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

  const staffHomeRoute =
    staffUser?.role === 'admin'
      ? '/admin'
      : staffUser?.role === 'reception'
      ? '/reception'
      : staffUser
      ? '/department'
      : '/login';

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#111111] flex flex-col justify-between">
      {/* Clean Header */}
      <header className="bg-white border-b border-[#E2DACB] px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#111111]">
                Hotel Signature Inn
              </h1>
              <p className="text-xs font-semibold text-[#9A7018]">
                QR Guest Concierge & Service Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {staffUser ? (
              <Link to={staffHomeRoute} className="btn-black">
                Go to My Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-black">
                  <LockKeyhole className="h-4 w-4 text-[#C89B3C]" />
                  Staff Sign In
                </Link>
                <Link to="/login?mode=register" className="btn-gold">
                  <UserPlus className="h-4 w-4" />
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-6 py-12 space-y-10">
        <div className="max-w-2xl space-y-3">
          <span className="inline-block rounded-full border border-[#DFC484] bg-[#FBF5E6] px-3.5 py-1 text-xs font-bold text-[#9A7018]">
            Simple • Fast • Multilingual
          </span>
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#111111] leading-tight">
            Instant Guest Care Without Calling Reception
          </h2>
          <p className="text-base text-neutral-700 leading-relaxed">
            Check guests in with a unique QR pass, let them chat with the AI Concierge in any
            language, and deliver requests straight to Housekeeping, Restaurant, Maintenance, or
            Concierge.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#C89B3C]">
            <div>
              <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ConciergeBell className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2">
                Reception Desk
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Check guests in, print or scan room QR codes on your phone, and check guests out in
                one click.
              </p>
            </div>
            <Link to="/reception" className="btn-outline w-full">
              Open Reception →
            </Link>
          </div>

          <div className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#111111]">
            <div>
              <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ClipboardList className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2">
                Department Queue
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                View incoming room orders & requests live and click Complete to automatically notify
                the guest.
              </p>
            </div>
            <Link to="/department" className="btn-outline w-full">
              Open Department Queue →
            </Link>
          </div>

          <div className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#C89B3C]">
            <div>
              <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2">
                Admin Dashboard
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Manage restaurant menu items, hotel Wi-Fi & timings, staff accounts, rooms, and all
                requests.
              </p>
            </div>
            <Link to="/admin" className="btn-outline w-full">
              Open Admin Dashboard →
            </Link>
          </div>
        </div>

        <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-4 bg-[#FBF5E6] border-[#DFC484]">
          <div className="flex items-center gap-3">
            <QrCode className="h-6 w-6 text-[#9A7018] shrink-0" />
            <p className="text-sm font-medium text-[#111111]">
              <strong>Tip for Phone QR Scanning:</strong> Connect your phone to the same Wi-Fi
              network as your laptop—generated QR codes automatically use your laptop’s Wi-Fi IP!
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E2DACB] bg-white px-6 py-4 text-center text-xs text-neutral-600">
        Hotel Signature Inn — Guest Concierge & Department Routing System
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
