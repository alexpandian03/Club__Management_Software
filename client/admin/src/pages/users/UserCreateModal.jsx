import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import FormField from '../../components/common/FormField.jsx';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export const UserCreateModal = ({ isOpen, onClose, roles = [], onSuccess }) => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setRoleId('');
      setMemberId('');
      setErrors({});

      // Fetch active members for the linked member dropdown
      setLoadingMembers(true);
      api.get('/members', { params: { limit: 100, status: 'Active' } })
        .then((res) => {
          setMembers(res.data?.data || []);
        })
        .catch(() => {
          setMembers([]);
        })
        .finally(() => {
          setLoadingMembers(false);
        });
    }
  }, [isOpen, roles]);

  const generateSecurePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*()_+';
    let generated = '';
    for (let i = 0; i < 14; i++) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(generated);
    setShowPassword(true);
  };

  const validate = () => {
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      newErrors.email = 'Please provide a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long.';
    }

    if (!roleId) {
      newErrors.roleId = 'A role assignment is required.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setErrors({});

    const payload = {
      email: email.trim().toLowerCase(),
      password,
      roleId,
      ...(memberId ? { memberId } : {})
    };

    try {
      await api.post('/users', payload);
      toast.success(`User account created for ${email.trim()}.`);
      // Never persist or log password
      setPassword('');
      setEmail('');
      onSuccess?.();
      onClose();
    } catch (err) {
      const errCode = err.code || err.response?.data?.error?.code;
      const errMsg = err.message || err.response?.data?.error?.message;

      if (errCode === 'CONFLICT' || err.status === 409) {
        setErrors((prev) => ({
          ...prev,
          email: 'An administrative account with this email address already exists.'
        }));
      } else {
        toast.error(errMsg || 'Failed to create user account.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setPassword('');
    setEmail('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Administrative User"
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="user-email" label="Email Address" required error={errors.email}>
          <Input
            id="user-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="officer@ourclub.org"
            required
            autoComplete="off"
          />
        </FormField>

        <FormField
          id="user-password"
          label="Password"
          required
          error={errors.password}
          hint="Minimum 8 characters with letters, numbers, and symbols."
        >
          <div className="relative">
            <Input
              id="user-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        <FormField label="Assigned Role" required error={errors.roleId} id="user-role">
          <Select
            id="user-role"
            name="roleId"
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            options={[
              { value: '', label: 'Select a role' },
              ...roles.map((r) => ({
                value: r._id,
                label: `${r.name}${r.isSystemRole ? ' (System)' : ''}`
              }))
            ]}
          />
        </FormField>

        <FormField label="Linked Club Member" hint="Optional link to existing club member record">
          <Select
            name="memberId"
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            disabled={loadingMembers}
            options={[
              { value: '', label: '— No linked member (System Account) —' },
              ...members.map((m) => {
                const name = `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.name || m.email;
                return {
                  value: m._id,
                  label: `${name} (${m.phone || m.membershipNumber || 'Member'})`
                };
              })
            ]}
          />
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
            variant="primary"
            disabled={isSubmitting}
            icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          >
            {isSubmitting ? 'Creating...' : 'Create Account'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default UserCreateModal;
