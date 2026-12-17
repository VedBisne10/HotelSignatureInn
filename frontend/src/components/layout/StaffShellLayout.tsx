import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BellRing,
  Building2,
  ClipboardList,
  ConciergeBell,
  LogOut,
  Menu,
  ShieldCheck,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { MobileAlertsModal } from '../notifications/MobileAlertsModal';

interface StaffShellLayoutProps {
  title: string;
  subtitle: string;
  isSocketConnected: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onTestSound?: () => void;
  liveAlertBanner?: string | null;
  children: React.ReactNode;
}

export const StaffShellLayout: React.FC<StaffShellLayoutProps> = ({
  title,
  subtitle,
  isSocketConnected,
  soundEnabled,
  onToggleSound,
  onTestSound,
  liveAlertBanner,
  children,
}) => {
  const { staffUser, clearStaffAuth } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);

  const handleLogout = () => {
    clearStaffAuth();
    navigate('/login');
  };

  const navItems = [
    ...(staffUser?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck }]
      : []),
    ...(staffUser?.role === 'admin' || staffUser?.role === 'reception'
      ? [{ to: '/reception', label: 'Reception & QR', icon: ConciergeBell }]
      : []),
    { to: '/department', label: 'Requests Queue', icon: ClipboardList },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col justify-between h-full">
      {/* Top: Brand & Navigation Links */}
      <div className="space-y-7">
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex items-center gap-3 pb-4 border-b border-[#E2DACB]"
        >
          <div className="emblem-3d h-11 w-11 shrink-0 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-serif text-base font-bold text-[#111111] leading-tight truncate">
              Hotel Signature Inn
            </div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7018] mt-0.5">
              Staff Portal
            </div>
          </div>
        </Link>

        <div className="space-y-2">
          <div className="px-2 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            Navigation
          </div>

          <nav className="flex flex-col items-start space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={active ? 'btn-text-nav-active w-full' : 'btn-text-nav w-full'}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#C89B3C]' : 'text-[#9A7018]'
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom: Staff Info, Sound Toggle & Sign Out */}
      <div className="space-y-3 pt-5 border-t border-[#E2DACB]">
        {staffUser && (
          <div className="rounded-xl bg-[#F9F6F0] border border-[#E2DACB] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#111111] truncate">
                {staffUser.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                  isSocketConnected ? 'text-emerald-700' : 'text-neutral-500'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSocketConnected ? 'bg-emerald-600' : 'bg-neutral-400'
                  }`}
                />
                {isSocketConnected ? 'Live' : 'Offline'}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-[#9A7018] capitalize mt-0.5">
              {staffUser.role.replace('_', ' ')}
              {staffUser.department ? ` • ${staffUser.department}` : ''}
            </div>
          </div>
        )}

        {onToggleSound && (
          <div className="flex flex-col items-start space-y-1">
            <button
              type="button"
              onClick={onToggleSound}
              className={`btn-outline !px-0 !text-xs ${
                soundEnabled ? '!text-[#9A7018]' : ''
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? 'Notification Sound: On' : 'Notification Sound: Muted'}
            </button>

            {onTestSound && (
              <button
                type="button"
                onClick={onTestSound}
                className="btn-outline !px-0 !text-xs"
              >
                <BellRing className="h-3.5 w-3.5 text-[#9A7018]" />
                Test Bell Sound
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAlertsModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="btn-outline !px-0 !text-xs !text-[#9A7018]"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile Phone Alerts (Push / Telegram)
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="btn-outline !px-0 !text-xs"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-[#111111] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 md:h-screen md:sticky md:top-0 bg-white/88 backdrop-blur-md border-r-2 border-[#E2DACB] p-5 shadow-sm print:hidden">
        <div className="w-full">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Top Bar */}
      <div className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-white/90 backdrop-blur-md border-b border-[#E2DACB] px-4 py-3 print:hidden">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
            <Building2 className="h-4 w-4" />
          </div>
          <span className="font-serif text-base font-bold text-[#111111]">
            Hotel Signature Inn
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="btn-outline !p-2"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex print:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r-2 border-[#C89B3C] p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 btn-outline !p-1.5"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Page Content */}
      <main className="relative flex-1 min-w-0 px-4 sm:px-6 md:px-10 py-7 overflow-x-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-gradient-to-bl from-[#F5D061]/20 via-[#DFC484]/10 to-transparent blur-3xl animate-orb-drift print:hidden"
        />
        <div className="relative z-10 max-w-5xl mx-auto animate-fade-up-3d">
          <div className="mb-6 pb-4 border-b border-[#E2DACB] print:hidden">
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#111111]">
              {title}
            </h1>
            <p className="text-sm text-neutral-600 mt-1">{subtitle}</p>
          </div>

          {liveAlertBanner && (
            <div className="mb-5 rounded-2xl border-2 border-[#C89B3C] bg-[#FBF5E6] px-4 py-3 flex items-center gap-2.5 text-sm font-bold text-[#111111] shadow-md animate-pop-in-3d print:hidden">
              <BellRing className="h-5 w-5 text-[#9A7018] shrink-0 animate-bounce" />
              <span>{liveAlertBanner}</span>
            </div>
          )}

          {children}
        </div>
      </main>

      {alertsModalOpen && (
        <MobileAlertsModal onClose={() => setAlertsModalOpen(false)} />
      )}
    </div>
  );
};
