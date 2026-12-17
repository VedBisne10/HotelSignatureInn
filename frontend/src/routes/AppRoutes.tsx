import React from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  ConciergeBell,
  Globe,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Tilt3DCard } from '../components/common/Tilt3DCard';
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

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Check-In & Activate Room QR',
    detail:
      'Every room has a permanent QR code that activates automatically as soon as Reception checks the guest in.',
  },
  {
    step: '02',
    title: 'Guest Scans & Texts',
    detail:
      'Guests scan the QR on their phone, confirm Room Number + Last Name, and chat in any language.',
  },
  {
    step: '03',
    title: 'AI Answers or Routes',
    detail:
      'Routine hotel/menu questions are answered instantly; room orders & requests route to the right department in English.',
  },
  {
    step: '04',
    title: 'Deliver & Complete',
    detail:
      'Department staff click Start → deliver to room → click Mark Completed (AI notifies guest; Check Out revokes QRs).',
  },
];

const NECESSARY_ACTIONS = [
  {
    role: 'Reception',
    text: 'Enter accurate Room Number & Guest Last Names at check-in, share/print the QR pass, and click Check Out when guests depart.',
  },
  {
    role: 'Departments',
    text: 'Keep your Requests Queue open with Sound On, click Start when taking a request, and click Mark Completed once delivered.',
  },
  {
    role: 'Escalations',
    text: 'Monitor Reception Requests for unusual queries the AI escalated—assist directly or use Move → Department to reassign.',
  },
  {
    role: 'Admin',
    text: 'Keep Restaurant Menu items (prices & Sold Out status) and Hotel Timings/Wi-Fi updated so the AI shares accurate info.',
  },
];

const AUTOMATED_ACTIONS = [
  {
    label: 'No Routine Info Calls',
    text: 'You do not need to answer repetitive calls for Wi-Fi passwords, breakfast/pool hours, policies, or menu prices—the AI handles them.',
  },
  {
    label: 'No Manual Translation',
    text: 'Guests can message in Hindi, Spanish, French, Arabic, etc.—tickets always arrive on staff dashboards in clear English.',
  },
  {
    label: 'No Manual Desk Forwarding',
    text: 'Reception does not need to relay towel, food, repair, or luggage calls—requests route straight to the concerned department.',
  },
  {
    label: 'No Completion Callbacks or Refreshing',
    text: 'No need to call the room after delivery or refresh the page—queues update live with a chime, and Mark Completed messages the guest automatically.',
  },
];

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
    <div className="relative min-h-screen bg-transparent text-[#111111] flex flex-col justify-between overflow-hidden">
      {/* Subtle 3D Ambient Floating Gold & Cream Glow Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-[#F5D061]/25 via-[#DFC484]/15 to-transparent blur-3xl animate-orb-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -left-28 h-80 w-80 rounded-full bg-gradient-to-tr from-[#C89B3C]/15 via-[#FBF5E6]/40 to-transparent blur-3xl animate-orb-drift"
      />

      {/* Clean Header */}
      <header className="relative z-10 bg-white/90 backdrop-blur-md border-b border-[#E2DACB] px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="group flex items-center gap-3">
            <div className="emblem-3d h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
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

          <div className="flex items-center gap-5">
            {staffUser ? (
              <Link to={staffHomeRoute} className="btn-outline">
                Go to My Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-outline">
                  <LockKeyhole className="h-4 w-4 text-[#C89B3C]" />
                  Staff Sign In
                </Link>
                <Link to="/login?mode=register" className="btn-outline !text-[#9A7018]">
                  <UserPlus className="h-4 w-4" />
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-12 space-y-12">
        {/* 3D Interactive Split Hero */}
        <div className="grid gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-4 animate-fade-up-3d">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC484] bg-[#FBF5E6] px-3.5 py-1 text-xs font-bold text-[#9A7018] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" />
              Simple • Fast • Multilingual
            </span>
            <h2 className="font-serif text-3xl md:text-5xl font-bold text-[#111111] leading-tight">
              Instant Guest Care Without Calling Reception
            </h2>
            <p className="text-base text-neutral-700 leading-relaxed max-w-xl">
              Check guests in with a unique QR pass, let them chat with the AI Concierge in any
              language, and deliver requests straight to Housekeeping, Restaurant, Maintenance, or
              Concierge.
            </p>
          </div>

          {/* 3D Floating Multi-Layer Concierge Showcase Stage */}
          <div className="lg:col-span-5 stage-3d animate-fade-up-3d stagger-2">
            <div className="animate-float-showcase">
              <Tilt3DCard
                maxTiltDeg={10}
                liftPx={8}
                className="card-surface p-6 border-2 border-[#DFC484] bg-gradient-to-br from-white via-[#FFFDF9] to-[#FBF5E6]"
              >
                {/* Floating Top-Right Z-Plane Gold Bell Badge */}
                <div className="animate-float-badge absolute -top-4 -right-3 rounded-2xl bg-[#111111] border-2 border-[#C89B3C] px-3.5 py-2 text-xs font-bold text-[#F5D061] shadow-xl flex items-center gap-1.5">
                  <ConciergeBell className="h-4 w-4 text-[#C89B3C]" />
                  24/7 Live AI Routing
                </div>

                <div className="space-y-4 preserve-3d">
                  <div className="flex items-center gap-3 depth-z-20">
                    <div className="h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] shadow-md">
                      <QrCode className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7018]">
                        Digital Room Keycard Pass
                      </div>
                      <div className="font-serif text-lg font-bold text-[#111111]">
                        Suite 204 • Guest Concierge
                      </div>
                    </div>
                  </div>

                  {/* Simulated 3D Chat & Auto-Routing Preview */}
                  <div className="rounded-xl bg-[#F9F6F0] border border-[#E2DACB] p-3.5 space-y-2.5 depth-z-10">
                    <div className="flex items-center justify-between text-[11px] font-bold text-neutral-600">
                      <span className="inline-flex items-center gap-1 text-[#111111]">
                        <Globe className="h-3.5 w-3.5 text-[#C89B3C]" />
                        Guest Message (Any Language)
                      </span>
                      <span className="text-emerald-700">● Instant</span>
                    </div>
                    <div className="rounded-lg bg-[#111111] text-white px-3 py-2 text-xs font-medium shadow">
                      “Could we please get 2 fresh bath towels to Room 204?”
                    </div>
                    <div className="rounded-lg bg-white border border-[#DFC484] px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#111111]">
                        Routed → Housekeeping Queue
                      </span>
                      <span className="rounded bg-[#FBF5E6] border border-[#DFC484] px-2 py-0.5 text-[10px] font-bold text-[#9A7018]">
                        0 Calls Needed
                      </span>
                    </div>
                  </div>
                </div>
              </Tilt3DCard>
            </div>
          </div>
        </div>

        {/* 3 Main Portals with Interactive 3D Tilt & Floating Emblems */}
        <div className="grid gap-6 md:grid-cols-3 stage-3d">
          <Tilt3DCard className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#C89B3C] animate-fade-up-3d stagger-1">
            <div className="preserve-3d">
              <div className="emblem-3d h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ConciergeBell className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2 depth-z-10">
                Reception Desk
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Check guests in, print or scan room QR codes on your phone, and check guests out in
                one click.
              </p>
            </div>
            <Link to="/reception" className="btn-outline w-full depth-z-10">
              Open Reception →
            </Link>
          </Tilt3DCard>

          <Tilt3DCard className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#111111] animate-fade-up-3d stagger-2">
            <div className="preserve-3d">
              <div className="emblem-3d h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ClipboardList className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2 depth-z-10">
                Department Queue
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                View incoming room orders & requests live and click Complete to automatically notify
                the guest.
              </p>
            </div>
            <Link to="/department" className="btn-outline w-full depth-z-10">
              Open Department Queue →
            </Link>
          </Tilt3DCard>

          <Tilt3DCard className="card-surface p-6 flex flex-col justify-between gap-5 border-t-4 border-t-[#C89B3C] animate-fade-up-3d stagger-3">
            <div className="preserve-3d">
              <div className="emblem-3d h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C] mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#111111] mb-2 depth-z-10">
                Admin Dashboard
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Manage restaurant menu images, hotel Wi-Fi & timings, staff accounts, rooms, and all
                requests.
              </p>
            </div>
            <Link to="/admin" className="btn-outline w-full depth-z-10">
              Open Admin Dashboard →
            </Link>
          </Tilt3DCard>
        </div>

        {/* End-to-End 4-Step Flow with 3D Hover Tilt */}
        <section className="space-y-4">
          <div>
            <h3 className="font-serif text-2xl font-bold text-[#111111]">
              How the System Works at a Glance
            </h3>
            <p className="text-sm text-neutral-600 mt-0.5">
              From guest arrival to room delivery in four automated steps.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 stage-3d">
            {WORKFLOW_STEPS.map((item, idx) => (
              <Tilt3DCard
                key={item.step}
                maxTiltDeg={6}
                liftPx={5}
                className={`card-surface p-5 space-y-2.5 animate-fade-up-3d stagger-${idx + 1}`}
              >
                <span className="inline-flex items-center justify-center rounded-lg bg-[#111111] px-2.5 py-1 text-xs font-bold text-[#F5D061] shadow-sm depth-z-10">
                  Step {item.step}
                </span>
                <h4 className="font-serif text-base font-bold text-[#111111]">
                  {item.title}
                </h4>
                <p className="text-xs text-neutral-600 leading-relaxed">{item.detail}</p>
              </Tilt3DCard>
            ))}
          </div>
        </section>

        {/* Staff Quick Guide: What is Necessary vs What is Automated */}
        <section className="grid gap-6 md:grid-cols-2">
          {/* Necessary Staff Actions */}
          <div className="card-surface card-3d-hover p-6 space-y-4 border-t-4 border-t-[#111111]">
            <div className="flex items-center gap-2.5 border-b border-[#E2DACB] pb-3">
              <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#F5D061] shadow-sm">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#111111]">
                  What Staff Need to Do
                </h3>
                <p className="text-xs text-neutral-600">
                  Essential actions required from your team
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {NECESSARY_ACTIONS.map((item) => (
                <li key={item.role} className="text-xs text-neutral-700 leading-relaxed flex gap-2.5">
                  <span className="shrink-0 mt-0.5 rounded bg-[#FBF5E6] border border-[#DFC484] px-2 py-0.5 text-[11px] font-bold text-[#111111] h-fit">
                    {item.role}
                  </span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Not Necessary / Handled Automatically */}
          <div className="card-surface card-3d-hover p-6 space-y-4 border-t-4 border-t-[#C89B3C]">
            <div className="flex items-center gap-2.5 border-b border-[#E2DACB] pb-3">
              <div className="h-9 w-9 rounded-xl bg-[#FBF5E6] border border-[#DFC484] flex items-center justify-center text-[#9A7018] shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#111111]">
                  What You Don’t Need to Worry About
                </h3>
                <p className="text-xs text-neutral-600">
                  Handled automatically by the AI & live routing
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {AUTOMATED_ACTIONS.map((item) => (
                <li key={item.label} className="text-xs text-neutral-700 leading-relaxed">
                  <strong className="text-[#111111]">{item.label}: </strong>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Wi-Fi QR Note */}
        <div className="card-surface card-3d-hover p-5 flex flex-wrap items-center justify-between gap-4 bg-[#FBF5E6] border-[#DFC484]">
          <div className="flex items-center gap-3">
            <QrCode className="h-6 w-6 text-[#9A7018] shrink-0 animate-gentle-float" />
            <p className="text-sm font-medium text-[#111111]">
              <strong>Tip for Phone QR Scanning:</strong> Connect your phone to the same Wi-Fi
              network as your laptop—generated QR codes automatically use your laptop’s Wi-Fi IP!
            </p>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[#E2DACB] bg-white/85 backdrop-blur-md px-6 py-4 text-center text-xs text-neutral-600">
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
