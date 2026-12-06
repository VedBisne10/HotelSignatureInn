import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, LockKeyhole, UserPlus } from 'lucide-react';
import loginHeroImg from '../../assets/images/login-hero.jpg';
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
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );
  const [health, setHealth] = useState<HealthDiagnostics | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F9F6F0]">
      {/* Left Side: Full-Bleed Edge-to-Edge Showcase Image */}
      <div className="lg:col-span-7 relative h-72 sm:h-96 lg:h-auto lg:min-h-screen bg-[#111111]">
        <img
          src={loginHeroImg}
          alt="Hotel Signature Inn Smart Concierge & Operations"
          decoding="sync"
          fetchPriority="high"
          className="w-full h-full object-cover object-[22%_center] contrast-[1.02]"
        />
        <div className="absolute top-6 left-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-xl bg-[#111111]/85 backdrop-blur-md border border-[#C89B3C]/70 px-4 py-2.5 text-white shadow-lg hover:bg-[#111111] transition"
          >
            <Building2 className="h-4 w-4 text-[#C89B3C]" />
            <span className="font-serif text-sm font-bold tracking-wide">
              Hotel Signature Inn
            </span>
          </Link>
        </div>
      </div>

      {/* Right Side: Full-Height Login & Create Account Section */}
      <div className="lg:col-span-5 flex items-center justify-center px-6 sm:px-12 py-10 lg:min-h-screen bg-[#F9F6F0] lg:border-l-2 border-[#DFC484]">
        <div className="max-w-md w-full space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#9A7018]">
              Staff & Operations Portal
            </p>
            <h1 className="font-serif text-3xl font-bold text-[#111111] mt-1">
              {mode === 'login' ? 'Welcome Back' : 'Create Staff Account'}
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              {mode === 'login'
                ? 'Sign in to access Reception, Department Queues, or Admin.'
                : 'Register a new staff member directly into MongoDB Atlas.'}
            </p>
          </div>

          {/* High-Contrast Sign In / Create Account Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-white p-1.5 border border-[#E2DACB] shadow-sm">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2.5 text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-[#111111] text-white shadow'
                  : 'bg-transparent text-[#111111] hover:bg-[#F9F6F0]'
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
              className={`rounded-lg py-2.5 text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-[#C89B3C] text-[#111111] shadow'
                  : 'bg-transparent text-[#111111] hover:bg-[#F9F6F0]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@signatureinn.com"
                    className="input-field !bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input-field !bg-white"
                  />
                </div>

                <button type="submit" disabled={loading} className="btn-black w-full py-3">
                  <LockKeyhole className="h-4 w-4 text-[#C89B3C]" />
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>

              <div className="border-t border-[#E2DACB] pt-4">
                <div className="text-xs text-neutral-600 mb-2">
                  Quick demo logins (password: <strong>Signature@123</strong>):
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
                      className="rounded-lg border border-[#CFC6B4] bg-white px-2.5 py-1 text-xs font-semibold text-[#111111] hover:bg-[#FBF5E6] hover:border-[#C89B3C]"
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
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="input-field !bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@signatureinn.com"
                    className="input-field !bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="input-field !bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'department_staff' | 'reception' | 'admin')
                    }
                    className="input-field !bg-white"
                  >
                    <option value="department_staff">Department Staff</option>
                    <option value="reception">Reception Desk</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                {role === 'department_staff' && (
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Department *
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                      className="input-field !bg-white"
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
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Password (min 8) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field !bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field !bg-white"
                  />
                </div>
              </div>

              {health?.staffRegistrationRequiresCode && (
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Staff Invite Code *
                  </label>
                  <input
                    type="password"
                    required
                    value={registrationCode}
                    onChange={(e) => setRegistrationCode(e.target.value)}
                    placeholder="Enter invite code"
                    className="input-field !bg-white"
                  />
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-gold w-full py-3">
                <UserPlus className="h-4 w-4" />
                {loading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
