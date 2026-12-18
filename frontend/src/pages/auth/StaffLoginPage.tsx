import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, LockKeyhole, UserPlus } from 'lucide-react';
import loginHeroImg from '../../assets/images/login-hero.jpg';
import { TermsAndPrivacyModal } from '../../components/auth/TermsAndPrivacyModal';
import { useAuth } from '../../context/AuthContext';
import { useDepartments } from '../../hooks/useDepartments';
import { extractErrorMessage, publicApi } from '../../services/api';
import {
  ApiSuccessResponse,
  DepartmentCode,
  HealthDiagnostics,
  StaffUser,
} from '../../types';

export const StaffLoginPage: React.FC = () => {
  const { setStaffAuth } = useAuth();
  const { departments } = useDepartments();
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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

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
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Data & Privacy Policy to continue.');
      return;
    }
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

    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and Data & Privacy Policy to create an account.');
      return;
    }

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

  const renderPolicyAgreement = () => (
    <label className="flex items-start gap-2.5 rounded-xl border border-[#E2DACB] bg-white/80 px-3 py-2.5 text-xs text-neutral-700 cursor-pointer select-none">
      <input
        type="checkbox"
        required
        checked={acceptedTerms}
        onChange={(e) => {
          setAcceptedTerms(e.target.checked);
          if (e.target.checked) setError(null);
        }}
        className="mt-0.5 h-4 w-4 rounded border-[#C89B3C] accent-[#111111] cursor-pointer shrink-0"
      />
      <span className="leading-snug">
        I agree to the{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setPolicyModal('terms');
          }}
          className="font-bold text-[#9A7018] underline hover:text-[#111111]"
        >
          Terms &amp; Conditions
        </button>{' '}
        and{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setPolicyModal('privacy');
          }}
          className="font-bold text-[#9A7018] underline hover:text-[#111111]"
        >
          Data &amp; Privacy Policy
        </button>
        .
      </span>
    </label>
  );

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-12 overflow-hidden bg-[#1B130C]">
      {/* Full-Page Blurred Luxury Lobby Background */}
      <img
        src={loginHeroImg}
        alt="Hotel Signature Inn Lobby"
        decoding="sync"
        fetchPriority="high"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center blur-md scale-105 brightness-[0.82]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#111111]/35 via-[#111111]/25 to-[#111111]/45"
      />

      {/* Top-Left Brand Link */}
      <div className="fixed top-5 left-5 z-20">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#111111]/80 backdrop-blur-md border border-[#DFC484]/70 px-4 py-2 text-white shadow-lg hover:bg-[#111111] hover:text-[#F5D061] transition-colors duration-200"
        >
          <Building2 className="h-4 w-4 text-[#F5D061]" />
          <span className="font-serif text-sm font-bold tracking-wide">
            Hotel Signature Inn
          </span>
        </Link>
      </div>

      {/* Centered Login & Create Account Card */}
      <div className="relative z-10 max-w-md w-full rounded-3xl bg-[#F9F6F0]/95 backdrop-blur-md border-2 border-[#DFC484] border-t-4 border-t-[#C89B3C] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-6 animate-fade-up-3d">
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
                : 'Register a new hotel staff account.'}
            </p>
          </div>

          {/* Boxless Sign In / Create Account Text Switcher */}
          <div className="flex items-center gap-6 border-b border-[#E2DACB] pb-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={mode === 'login' ? 'btn-text-tab-active' : 'btn-text-tab'}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={mode === 'register' ? 'btn-text-tab-active' : 'btn-text-tab'}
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
              <form
                key="staff-login-form"
                onSubmit={(e) => void handleLogin(e)}
                className="space-y-4 animate-pop-in-3d"
              >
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

                {renderPolicyAgreement()}

                <button
                  type="submit"
                  disabled={loading || !acceptedTerms}
                  className="btn-black w-full py-3 disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  <LockKeyhole className="h-4 w-4 text-[#C89B3C]" />
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            </>
          ) : (
            <form
              key="staff-register-form"
              onSubmit={(e) => void handleRegister(e)}
              className="space-y-3.5 animate-pop-in-3d"
            >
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
                      {departments.map((dept) => (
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

              {renderPolicyAgreement()}

              <button
                type="submit"
                disabled={loading || !acceptedTerms}
                className="btn-gold w-full py-3 disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <UserPlus className="h-4 w-4" />
                {loading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}
      </div>

      {policyModal && (
        <TermsAndPrivacyModal
          initialSection={policyModal}
          onAccept={() => {
            setAcceptedTerms(true);
            setError(null);
          }}
          onClose={() => setPolicyModal(null)}
        />
      )}
    </div>
  );
};
