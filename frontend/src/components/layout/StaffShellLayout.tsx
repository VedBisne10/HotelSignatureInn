import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  ConciergeBell,
  LogOut,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface StaffShellLayoutProps {
  title: string;
  subtitle: string;
  isSocketConnected: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  children: React.ReactNode;
}

export const StaffShellLayout: React.FC<StaffShellLayoutProps> = ({
  title,
  subtitle,
  isSocketConnected,
  soundEnabled,
  onToggleSound,
  children,
}) => {
  const { staffUser, clearStaffAuth } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    clearStaffAuth();
    navigate('/login');
  };

  const navItems = [
    ...(staffUser?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }]
      : []),
    ...(staffUser?.role === 'admin' || staffUser?.role === 'reception'
      ? [{ to: '/reception', label: 'Reception & QR', icon: ConciergeBell }]
      : []),
    { to: '/department', label: 'Requests Queue', icon: ClipboardList },
  ];

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#111111] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#E2DACB] bg-white px-4 md:px-8 py-3.5 shadow-sm print:hidden">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/" className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-lg font-bold text-[#111111] leading-tight">
                  Hotel Signature Inn
                </div>
                <div className="text-[11px] font-semibold text-[#9A7018] capitalize">
                  {staffUser?.name} • {staffUser?.role.replace('_', ' ')}
                  {isSocketConnected ? ' • Live' : ''}
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={
                      active
                        ? 'btn-black !py-2 !px-3.5 !text-xs'
                        : 'btn-outline !py-2 !px-3.5 !text-xs'
                    }
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#C89B3C]' : 'text-[#111111]'}`} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className={
                  soundEnabled
                    ? 'btn-gold !py-2 !px-3 !text-xs'
                    : 'btn-outline !py-2 !px-3 !text-xs'
                }
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {soundEnabled ? 'Sound On' : 'Muted'}
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="btn-outline !py-2 !px-3.5 !text-xs"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-7">
        <div className="mb-6 print:hidden">
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-[#111111]">{title}</h1>
          <p className="text-sm text-neutral-600 mt-1">{subtitle}</p>
        </div>
        {children}
      </main>
    </div>
  );
};
