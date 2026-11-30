import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert, CheckCircle, Eye, EyeOff, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import api from '../services/api.js';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import FormField from '../components/common/FormField.jsx';

export const ChangePasswordPage = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { completePasswordChange, logout } = useAuth();
  const { showSuccess } = useToast();
  const navigate = useNavigate();

  // Password Strength Validations per API.md
  const hasMinLength = newPassword.length >= 8;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasLowercase = /[a-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const isStrong = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentPassword) {
      setErrorMsg('Current password is required.');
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

    if (currentPassword === newPassword) {
      setErrorMsg('New password cannot be identical to your current password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword
      });

      await completePasswordChange(res);
      showSuccess('Your password has been changed successfully. Welcome to your workspace!');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password. Please verify your current password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4 sm:p-6 select-none">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-none p-6 sm:p-8">
        {/* Warning Banner */}
        <div className="mb-6 p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3 text-amber-900">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold block">Password Change Required</span>
            Your account requires an immediate password update before you can access confidential club records.
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-slate-900" />
            Set New Password
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Choose a strong password combining letters, numbers, and symbols.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-relaxed" role="alert">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField id="current-password" label="Current Password" required>
            <Input
              id="current-password"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={isLoading}
              required
              suffix={
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  className="p-1 text-slate-400 hover:text-slate-700 focus:outline-none"
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                >
                  {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              }
            />
          </FormField>

          <FormField id="new-password" label="New Password" required>
            <Input
              id="new-password"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create new strong password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isLoading}
              required
              suffix={
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  className="p-1 text-slate-400 hover:text-slate-700 focus:outline-none"
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                >
                  {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              }
            />
          </FormField>

          {/* Real-time Checklist */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-[11px] space-y-1">
            <p className="font-semibold text-slate-700 mb-1.5">Password Requirements:</p>
            <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-green-700' : 'text-slate-500'}`}>
              <CheckCircle className={`w-3.5 h-3.5 ${hasMinLength ? 'text-green-600' : 'text-slate-300'}`} />
              <span>At least 8 characters long</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasUppercase && hasLowercase ? 'text-green-700' : 'text-slate-500'}`}>
              <CheckCircle className={`w-3.5 h-3.5 ${hasUppercase && hasLowercase ? 'text-green-600' : 'text-slate-300'}`} />
              <span>Uppercase & lowercase letters</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasNumber ? 'text-green-700' : 'text-slate-500'}`}>
              <CheckCircle className={`w-3.5 h-3.5 ${hasNumber ? 'text-green-600' : 'text-slate-300'}`} />
              <span>At least one number (0-9)</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasSpecial ? 'text-green-700' : 'text-slate-500'}`}>
              <CheckCircle className={`w-3.5 h-3.5 ${hasSpecial ? 'text-green-600' : 'text-slate-300'}`} />
              <span>At least one special character (!@#$%^&*...)</span>
            </div>
          </div>

          <FormField id="confirm-password" label="Confirm New Password" required>
            <Input
              id="confirm-password"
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
                  className="p-1 text-slate-400 hover:text-slate-700 focus:outline-none"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              }
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            className="w-full mt-2"
            isLoading={isLoading}
            disabled={!isStrong || !currentPassword || !confirmPassword}
          >
            Update Password & Continue
          </Button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 flex justify-center">
          <button
            type="button"
            onClick={() => logout()}
            className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1.5 transition-colors focus:outline-none"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out Instead
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChangePasswordPage;
