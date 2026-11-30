import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft
} from 'lucide-react';
import api from '../services/api.js';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import FormField from '../components/common/FormField.jsx';

export const ResetPasswordPage = () => {
  const { token: paramToken } = useParams();
  // Capture token synchronously on initial mount before replaceState strips it (StrictMode-safe)
  const [token] = useState(() => {
    if (paramToken?.trim()) return paramToken.trim();
    const params = new URLSearchParams(window.location.search);
    return params.get('token')?.trim() || '';
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tokenInvalid, setTokenInvalid] = useState(!token);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Strip token from address bar, enforce no-referrer, and validate token without consuming it
  useEffect(() => {
    let isMounted = true;

    if (token && (window.location.search || paramToken)) {
      window.history.replaceState({}, '', '/admin/reset-password');
    }

    if (token) {
      api.post('/auth/validate-reset-token', { token }).catch((err) => {
        if (!isMounted) return;
        if (err?.status === 400 || err?.code === 'INVALID_RESET_TOKEN') {
          setTokenInvalid(true);
        }
      });
    }

    // Enforce no-referrer policy while on this page
    const existingMeta = document.querySelector('meta[name="referrer"]');
    const previousContent = existingMeta?.getAttribute('content') || null;
    let createdMeta = null;
    if (existingMeta) {
      existingMeta.setAttribute('content', 'no-referrer');
    } else {
      createdMeta = document.createElement('meta');
      createdMeta.setAttribute('name', 'referrer');
      createdMeta.setAttribute('content', 'no-referrer');
      document.head.appendChild(createdMeta);
    }

    return () => {
      isMounted = false;
      if (createdMeta && createdMeta.parentNode) {
        createdMeta.parentNode.removeChild(createdMeta);
      } else if (existingMeta && previousContent !== null) {
        existingMeta.setAttribute('content', previousContent);
      }
    };
  }, [token, paramToken]);

  // Password Strength Validations
  const hasMinLength = newPassword.length >= 8;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasLowercase = /[a-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const isStrong = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setTokenInvalid(true);
      return;
    }

    if (!isStrong) {
      setErrorMsg('New password does not meet the mandatory security requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await api.post('/auth/reset-password-with-token', {
        token,
        newPassword
      });
      setIsSuccess(true);
    } catch (err) {
      if (err.code === 'INVALID_RESET_TOKEN' || err.status === 400) {
        setTokenInvalid(true);
        setErrorMsg(err.message || 'This reset link is invalid or has expired.');
      } else {
        setErrorMsg(err.message || 'Unable to reset password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Set New Password</h1>
            <p className="text-xs text-slate-500">
              Choose a strong password for your admin account.
            </p>
          </div>
        </div>

        {isSuccess ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-3 text-xs text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Password reset complete</p>
                <p className="leading-relaxed">
                  Your password has been updated and all previous sessions have been signed out. You can now sign in with your new password.
                </p>
              </div>
            </div>

            <Link
              to="/admin/login"
              className="inline-flex items-center justify-center w-full h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              Sign In with New Password
            </Link>
          </div>
        ) : tokenInvalid ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-xs text-red-900"
            >
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Invalid or Expired Reset Link</p>
                <p className="leading-relaxed">
                  {errorMsg || 'This password reset link is invalid, has already been used, or has expired. Reset links are valid for 30 minutes.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <Link
                to="/admin/forgot-password"
                className="font-semibold text-slate-900 underline hover:text-slate-700"
              >
                Request a new reset link
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-800"
              >
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <FormField id="reset-new-password" label="New Password" required>
              <Input
                id="reset-new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isLoading}
                required
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
            </FormField>

            {/* Strength Checklist */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
              <p className="font-semibold text-slate-700">Password Requirements:</p>
              <ul className="space-y-1 text-[11px]">
                <li className={hasMinLength ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                  {hasMinLength ? '✓' : '•'} At least 8 characters
                </li>
                <li className={hasUppercase ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                  {hasUppercase ? '✓' : '•'} One uppercase letter (A-Z)
                </li>
                <li className={hasLowercase ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                  {hasLowercase ? '✓' : '•'} One lowercase letter (a-z)
                </li>
                <li className={hasNumber ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                  {hasNumber ? '✓' : '•'} One number (0-9)
                </li>
                <li className={hasSpecial ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                  {hasSpecial ? '✓' : '•'} One special character (!@#$...)
                </li>
              </ul>
            </div>

            <FormField id="reset-confirm-password" label="Confirm New Password" required>
              <Input
                id="reset-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                required
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              disabled={isLoading}
              className="w-full justify-center"
            >
              Reset Password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
