import React, { useState } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import FormField from '../../components/common/FormField.jsx';
import { Eye, EyeOff, KeyRound, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export const UserResetPasswordModal = ({ isOpen, onClose, user = null, onSuccess }) => {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const generateSecurePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*()_+';
    let generated = '';
    for (let i = 0; i < 14; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(generated);
    setShowPassword(true);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Password is required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      await api.post('/auth/reset-password', {
        userId: user._id,
        password: password,
        temporaryPassword: password
      });
      toast.success(`Password successfully reset for ${user.email}.`);
      setPassword('');
      onSuccess?.();
      onClose();
    } catch (err) {
      const errMsg = err.message || err.response?.data?.error?.message;
      toast.error(errMsg || 'Failed to reset user password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setPassword('');
    setError('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Reset User Password"
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Warning Callout */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start space-x-2.5 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            Resetting password for <span className="font-mono font-semibold">{user?.email}</span> will immediately revoke all active sessions.
          </div>
        </div>

        <FormField
          id="reset-password"
          label="New Password"
          required
          error={error}
          hint="Minimum 8 characters with letters, numbers, and symbols."
        >
          <div className="relative">
            <Input
              id="reset-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="••••••••••••"
              required
              autoComplete="new-password"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="p-1 text-slate-400 hover:text-slate-700"
                title={showPassword ? 'Hide Password' : 'Show Password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={generateSecurePassword}
                className="p-1 text-slate-400 hover:text-slate-900"
                title="Generate Secure Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            </div>
          </div>
        </FormField>

        <div className="flex justify-end items-center space-x-3 pt-4 border-t border-slate-200">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={isSubmitting}
            icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          >
            {isSubmitting ? 'Resetting...' : 'Reset Password'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default UserResetPasswordModal;
