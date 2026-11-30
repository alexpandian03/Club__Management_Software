import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Shield, Eye, EyeOff, AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import FormField from '../components/common/FormField.jsx';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isSessionExpired = Boolean(location.state?.sessionExpired);
  const fromLocation = location.state?.from;
  const fromPath =
    fromLocation?.pathname && fromLocation.pathname !== '/admin/login'
      ? `${fromLocation.pathname}${fromLocation.search || ''}`
      : '/admin/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLocked(false);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter both email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const loggedInUser = await login(cleanEmail, password);

      if (loggedInUser.mustChangePassword) {
        navigate('/admin/change-password', { replace: true });
      } else {
        navigate(fromPath, { replace: true });
      }
    } catch (err) {
      if (err.code === 'ACCOUNT_LOCKED' || err.status === 423) {
        setIsLocked(true);
        setErrorMsg('Account locked due to consecutive failed attempts. Please wait 15 minutes or contact a Super Admin to unlock your account.');
      } else if (err.code === 'UNAUTHORIZED' || err.status === 401) {
        // Generic feedback per security invariants: never reveal whether email or password was wrong
        setErrorMsg('Invalid email or password.');
      } else {
        setErrorMsg(err.message || 'Unable to sign in. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      {/* Left 45%: Brand Panel (Desktop) per DESIGN.md */}
      <div className="lg:w-[45%] bg-[#134E4A] text-white p-8 lg:p-12 flex flex-col justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F766E] border border-[#14B8A6]/40 flex items-center justify-center">
            <Shield className="w-5 h-5 text-[#5EEAD4]" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-wider uppercase text-white">
              Club Management Platform
            </h1>
            <p className="text-[11px] text-[#CCFBF1]/80 font-medium">
              Member & Service Portal
            </p>
          </div>
        </div>

        <div className="my-10 lg:my-auto max-w-md">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-widest text-[#134E4A] bg-[#CCFBF1] px-2.5 py-1 rounded mb-4">
            Service Above Self
          </span>
          <h2 className="text-2xl lg:text-3xl font-bold text-white tracking-tight leading-snug">
            Run your club with clarity, transparency and impact.
          </h2>
          <p className="text-xs text-[#CCFBF1]/80 mt-3 leading-relaxed">
            Manage members, track receipts, record service projects, and keep every club record in one secure place.
          </p>
        </div>

        <div className="text-[11px] text-[#5EEAD4]/80" />
      </div>

      {/* Right 55%: Login Form Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-[#134E4A] tracking-tight">
              Administrative Sign In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your officer credentials to access your administrative workspace.
            </p>
          </div>

          {/* Session Expired Banner */}
          {isSessionExpired && !errorMsg && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2.5 text-xs text-blue-900 animate-in fade-in">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>Your administrative session has expired. Please sign in again to continue.</span>
            </div>
          )}

          {/* Error / Lockout Banner */}
          {errorMsg && (
            <div
              className={`mb-4 p-3 rounded-lg flex items-start gap-2.5 text-xs animate-in fade-in ${
                isLocked
                  ? 'bg-red-50 border border-red-300 text-red-900'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormField id="login-email" label="Email Address" required>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="officer@ourclub.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </FormField>

            <FormField id="login-password" label="Password" required>
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="p-1 text-slate-400 hover:text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-900 rounded"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                }
              />
            </FormField>

            <div className="flex items-center justify-end">
              <Link
                to="/admin/forgot-password"
                className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
            >
              Sign In to Workspace
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <p className="text-[11px] text-slate-500">
              Need account assistance? Contact your club's Super Administrator.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
