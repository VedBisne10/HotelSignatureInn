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
  Wifi,
  WifiOff,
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
      ? [{ to: '/admin', label: 'Admin Suite', icon: ShieldCheck }]
      : []),
    ...(staffUser?.role === 'admin' || staffUser?.role === 'reception'
      ? [{ to: '/reception', label: 'Front Desk & QR', icon: ConciergeBell }]
      : []),
    { to: '/department', label: 'Department Queue', icon: ClipboardList },
  ];

  return (
    <div className="min-h-screen bg-ivory-100 text-stone-800 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md px-4 md:px-8 py-3.5 shadow-sm print:hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="h-10 w-10 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 shadow-sm group-hover:bg-champagne-100 transition">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-base font-semibold text-stone-900 leading-tight tracking-tight">
                  Hotel Signature Inn
                </div>
                <div className="text-[11px] font-medium uppercase tracking-widest text-champagne-600">
                  Hospitality Operations
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1 rounded-xl bg-ivory-200/70 p-1 border border-stone-200/70">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-espresso-900 text-white shadow-sm'
                        : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                isSocketConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-stone-200 bg-stone-100 text-stone-500'
              }`}
            >
              {isSocketConnected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  Live Sync
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  Connecting
                </>
              )}
            </span>

            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Mute new-ticket chime' : 'Enable new-ticket chime'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  soundEnabled
                    ? 'border-champagne-200 bg-champagne-50 text-champagne-700 hover:bg-champagne-100'
                    : 'border-stone-200 bg-stone-100 text-stone-500 hover:text-stone-700'
                }`}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {soundEnabled ? 'Chime On' : 'Muted'}
              </button>
            )}

            {staffUser && (
              <div className="hidden sm:flex flex-col items-end text-right border-l border-stone-200 pl-3">
                <span className="text-xs font-semibold text-stone-800">{staffUser.name}</span>
                <span className="text-[11px] text-stone-500 capitalize">
                  {staffUser.role.replace('_', ' ')}
                  {staffUser.department ? ` • ${staffUser.department}` : ''}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8">
        <div className="mb-7 print:hidden">
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-stone-900 tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-stone-500 mt-1.5 max-w-3xl">{subtitle}</p>
        </div>
        {children}
      </main>
    </div>
  );
};
