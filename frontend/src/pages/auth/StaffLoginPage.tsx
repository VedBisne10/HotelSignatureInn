import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Database, LockKeyhole, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage, publicApi } from '../../services/api';
import {
  ALL_DEPARTMENTS,
  ApiSuccessResponse,
  DepartmentCode,
  HealthDiagnostics,
  StaffUser,
} from '../../types';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@signatureinn.com' },
  { label: 'Reception', email: 'reception@signatureinn.com' },
  { label: 'Housekeeping', email: 'housekeeping@signatureinn.com' },
  { label: 'Restaurant', email: 'restaurant@signatureinn.com' },
  { label: 'Maintenance', email: 'maintenance@signatureinn.com' },
  { label: 'Concierge', email: 'concierge@signatureinn.com' },
];

export const StaffLoginPage: React.FC = () => {
  const { setStaffAuth } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [health, setHealth] = useState<HealthDiagnostics | null>(null);

  // Shared & Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Create Account fields
  const [name, setName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'department_staff' | 'reception' | 'admin'>(
    'department_staff'
  );
  const [department, setDepartment] = useState<DepartmentCode>('housekeeping');
  const [registrationCode, setRegistrationCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    publicApi
      .get<ApiSuccessResponse<HealthDiagnostics>>('/health')
      .then((res) => setHealth(res.data.data))
      .catch(() => undefined);
  }, []);

  const redirectByRole = (user: StaffUser) => {
    if (user.role === 'admin') {
      navigate('/admin');
    } else if (user.role === 'reception') {
      navigate('/reception');
    } else {
      navigate('/department');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await publicApi.post<
        ApiSuccessResponse<{ token: string; user: StaffUser }>
      >('/auth/staff/login', {
        email: email.trim(),
        password,
      });

      const { token, user } = res.data.data;
      setStaffAuth(token, user);
      redirectByRole(user);
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid staff email or password'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await publicApi.post<
        ApiSuccessResponse<{ token: string; user: StaffUser }>
      >('/auth/staff/register', {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        department:
          role === 'department_staff'
            ? department
            : role === 'reception'
            ? 'reception'
            : undefined,
        phone: phone.trim() || undefined,
        registrationCode: registrationCode.trim() || undefined,
      });

      const { token, user } = res.data.data;
      setStaffAuth(token, user);
      redirectByRole(user);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create staff account'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-ivory-50 via-ivory-100 to-ivory-200/70 text-stone-800 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl border border-stone-200/90 bg-white p-7 md:p-8 shadow-luxury-lg space-y-5 my-6 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-champagne-200 via-champagne-500 to-champagne-200" />

        <div className="flex items-center justify-between gap-2 pt-1">
          <Link to="/" className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600 shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-semibold text-stone-900 leading-tight">
                Hotel Signature Inn
              </h1>
              <p className="text-[11px] font-medium uppercase tracking-widest text-champagne-600">
                Staff & Operations Suite
              </p>
            </div>
          </Link>

          {health && (
            <span
              title="MongoDB Atlas Connection Status"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                health.database === 'connected'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Database className="h-3 w-3" />
              Atlas: {health.database}
            </span>
          )}
        </div>

        {/* Sign In / Create Account Mode Switcher */}
        <div className="grid grid-cols-2 rounded-xl border border-stone-200 bg-ivory-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'login'
                ? 'bg-espresso-900 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === 'register'
                ? 'bg-espresso-900 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <>
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Staff Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@signatureinn.com"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-espresso-900 py-3 text-sm font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm transition"
              >
                <LockKeyhole className="h-4 w-4 text-champagne-200" />
                {loading ? 'Signing In...' : 'Sign In to Suite'}
              </button>
            </form>

            <div className="border-t border-stone-100 pt-4">
              <div className="text-[11px] text-stone-500 mb-2">
                Quick-fill seeded staff roles (default password:{' '}
                <code className="font-semibold text-stone-700">Signature@123</code>):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('Signature@123');
                    }}
                    className="rounded-lg border border-stone-200 bg-ivory-100 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:border-champagne-500/50 hover:bg-champagne-50 transition"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => void handleRegister(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2 text-sm text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Staff Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@signatureinn.com"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555-0100"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Staff Role *
                </label>
                <select
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as 'department_staff' | 'reception' | 'admin')
                  }
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                >
                  <option value="department_staff">Department Staff</option>
                  <option value="reception">Reception / Front Desk</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              {role === 'department_staff' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Department *
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                    className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                  >
                    {ALL_DEPARTMENTS.map((dept) => (
                      <option key={dept.code} value={dept.code}>
                        {dept.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Password (min 8 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {health?.staffRegistrationRequiresCode && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Staff Invite Code *
                </label>
                <input
                  type="password"
                  required
                  value={registrationCode}
                  onChange={(e) => setRegistrationCode(e.target.value)}
                  placeholder="Enter property registration code"
                  className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-900 focus:border-champagne-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-espresso-900 py-3 text-sm font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm transition"
            >
              <UserPlus className="h-4 w-4 text-champagne-200" />
              {loading ? 'Saving to MongoDB Atlas...' : 'Create Account & Enter Suite'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
