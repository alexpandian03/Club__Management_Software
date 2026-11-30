import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Select from '../../components/common/Select.jsx';
import FormField from '../../components/common/FormField.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export const UserEditModal = ({ isOpen, onClose, user = null, roles = [], onSuccess }) => {
  const toast = useToast();
  const [roleId, setRoleId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [showReactivateConfirm, setShowReactivateConfirm] = useState(false);
  const [pendingActiveStatus, setPendingActiveStatus] = useState(null);

  const userId = user?._id;
  useEffect(() => {
    if (isOpen && user) {
      setRoleId(user.roleId?._id || user.role?._id || user.roleId || '');
      setIsActive(Boolean(user.isActive));
      setPendingActiveStatus(null);
    }
  }, [isOpen, userId]);

  const handleActiveSelectChange = (e) => {
    const val = e.target.value === 'true';
    if (!val && user?.isActive) {
      // Prompt confirm dialog when deactivating
      setPendingActiveStatus(false);
      setShowDeactivateConfirm(true);
    } else if (val && !user?.isActive) {
      // Prompt confirm dialog when reactivating
      setPendingActiveStatus(true);
      setShowReactivateConfirm(true);
    } else {
      setIsActive(val);
    }
  };

  const handleConfirmDeactivate = () => {
    setIsActive(false);
    setShowDeactivateConfirm(false);
  };

  const handleCancelDeactivate = () => {
    setShowDeactivateConfirm(false);
    setPendingActiveStatus(null);
  };

  const handleConfirmReactivate = () => {
    setIsActive(true);
    setShowReactivateConfirm(false);
  };

  const handleCancelReactivate = () => {
    setShowReactivateConfirm(false);
    setPendingActiveStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;

    setIsSubmitting(true);
    try {
      const payload = {
        roleId,
        isActive
      };

      await api.put(`/users/${user._id}`, payload);
      toast.success(`User profile updated for ${user.email}.`);
      onSuccess?.();
      onClose();
    } catch (err) {
      const errCode = err.code || err.response?.data?.error?.code;
      const errMsg = err.message || err.response?.data?.error?.message;

      if (errCode === 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN' || err.status === 422) {
        toast.error('Cannot deactivate or demote the last active Super Admin.');
        // Revert control state so user is not shown as deactivated
        setIsActive(true);
      } else {
        toast.error(errMsg || 'Failed to update user profile.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Edit User Profile"
        size="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
              Email Address
            </label>
            <div className="p-2.5 bg-slate-100 rounded-lg text-sm text-slate-700 font-mono">
              {user?.email}
            </div>
          </div>

          <FormField label="Assigned Role">
            <Select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              options={roles.map((r) => ({
                value: r._id,
                label: `${r.name}${r.isSystemRole ? ' (System)' : ''}`
              }))}
            />
          </FormField>

          <FormField label="Account Status">
            <Select
              value={isActive ? 'true' : 'false'}
              onChange={handleActiveSelectChange}
              options={[
                { value: 'true', label: 'Active (Permitted to log in)' },
                { value: 'false', label: 'Deactivated (Access revoked immediately)' }
              ]}
            />
          </FormField>

          <div className="flex justify-end items-center space-x-3 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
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
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deactivate confirmation dialog */}
      <ConfirmDialog
        isOpen={showDeactivateConfirm}
        onClose={handleCancelDeactivate}
        onConfirm={handleConfirmDeactivate}
        title="Deactivate User Account?"
        message={`Are you sure you want to deactivate ${user?.email}? All active sessions and refresh tokens will be revoked immediately.`}
        confirmLabel="Deactivate Account"
        variant="danger"
      />

      {/* Reactivate confirmation dialog */}
      <ConfirmDialog
        isOpen={showReactivateConfirm}
        onClose={handleCancelReactivate}
        onConfirm={handleConfirmReactivate}
        title="Reactivate User Account?"
        message={`Are you sure you want to reactivate ${user?.email}? This will restore access to the admin portal.`}
        confirmLabel="Reactivate Account"
        variant="primary"
      />
    </>
  );
};

export default UserEditModal;
