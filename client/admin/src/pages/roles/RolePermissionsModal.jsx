import React, { useState, useEffect, useMemo } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { Lock, AlertTriangle, ShieldCheck, Check, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

/**
 * Human-readable area grouping labels per requirements
 * (no hardcoded permission strings, only area grouping labels).
 */
const AREA_LABELS = {
  settings: 'Club Settings',
  users: 'User Administration',
  roles: 'Role Governance',
  members: 'Members Directory',
  subscriptions: 'Subscriptions & Dues',
  payments: 'Payments & Receipts',
  accounts: 'Accounts & Finance',
  projects: 'Projects Hub',
  meetings: 'Meetings & Minutes',
  pages: 'Dynamic Pages',
  news: 'News & Announcements',
  enquiries: 'Public Enquiries',
  uploads: 'Media Uploads',
  dashboard: 'Dashboard & Analytics',
  general: 'General Permissions'
};

const getAreaForPermission = (perm = '') => {
  if (perm.startsWith('project_expense')) return 'accounts';
  const prefix = perm.split(':')[0];
  return AREA_LABELS[prefix] ? prefix : 'general';
};

export const RolePermissionsModal = ({
  isOpen,
  onClose,
  role = null,
  allPermissionsCatalog = [],
  onSuccess
}) => {
  const toast = useToast();
  const isSuperAdmin = role?.name === 'Super Admin';

  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [initialPermissions, setInitialPermissions] = useState([]);
  const [showConfirmDiff, setShowConfirmDiff] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const roleId = role?._id;
  useEffect(() => {
    if (isOpen && role) {
      const perms = Array.isArray(role.permissions) ? [...role.permissions] : [];
      setSelectedPermissions(perms);
      setInitialPermissions(perms);
    }
  }, [isOpen, roleId]);

  // Group permissions dynamically by area
  const groupedPermissions = useMemo(() => {
    const groups = {};
    allPermissionsCatalog.forEach((perm) => {
      if (perm === '*') return; // Skip wildcard in catalog
      const areaKey = getAreaForPermission(perm);
      if (!groups[areaKey]) {
        groups[areaKey] = {
          label: AREA_LABELS[areaKey] || areaKey,
          permissions: []
        };
      }
      groups[areaKey].permissions.push(perm);
    });
    return groups;
  }, [allPermissionsCatalog]);

  const handleTogglePermission = (perm) => {
    if (isSuperAdmin) return;
    if (selectedPermissions.includes(perm)) {
      setSelectedPermissions(selectedPermissions.filter((p) => p !== perm));
    } else {
      setSelectedPermissions([...selectedPermissions, perm]);
    }
  };

  const handleToggleGroup = (permsInGroup) => {
    if (isSuperAdmin) return;
    const allSelected = permsInGroup.every((p) => selectedPermissions.includes(p));
    if (allSelected) {
      setSelectedPermissions(selectedPermissions.filter((p) => !permsInGroup.includes(p)));
    } else {
      const combined = Array.from(new Set([...selectedPermissions, ...permsInGroup]));
      setSelectedPermissions(combined);
    }
  };

  // Diff calculation
  const added = selectedPermissions.filter((p) => !initialPermissions.includes(p));
  const removed = initialPermissions.filter((p) => !selectedPermissions.includes(p));
  const hasChanges = added.length > 0 || removed.length > 0;

  const handleSaveClick = (e) => {
    e.preventDefault();
    if (!hasChanges) {
      onClose();
      return;
    }
    setShowConfirmDiff(true);
  };

  const handleConfirmSave = async () => {
    if (!role?._id || isSuperAdmin) return;

    setIsSubmitting(true);
    try {
      await api.put(`/roles/${role._id}`, {
        permissions: selectedPermissions
      });
      toast.success(`Role permissions updated for "${role.name}".`);
      setShowConfirmDiff(false);
      onSuccess?.();
      onClose();
    } catch (err) {
      const errCode = err.code || err.response?.data?.error?.code;
      const errMsg = err.message || err.response?.data?.error?.message;

      if (errCode === 'IMMUTABLE_ROLE' || err.status === 422) {
        toast.error('Super Admin role permissions are immutable and cannot be modified.');
      } else {
        toast.error(errMsg || 'Failed to update role permissions.');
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
        title={`Role Permissions: ${role?.name || ''}`}
        size="2xl"
      >
        <div className="space-y-6">
          {/* Header Card / Immutable Banner */}
          {isSuperAdmin ? (
            <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 flex items-start space-x-3 text-slate-800">
              <Lock className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-sm">Super Admin Role is Immutable</h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  The Super Admin role holds global system permissions (wildcard <code className="font-mono bg-slate-200 px-1 py-0.5 rounded">*</code>) and cannot be modified.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start space-x-3 text-slate-900">
              <ShieldCheck className="w-5 h-5 text-slate-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <span className="font-semibold text-sm block">{role?.description || 'Custom Role'}</span>
                <p className="text-slate-600">
                  Select permissions to grant. Changes will apply immediately on the user's next request without re-login.
                </p>
              </div>
            </div>
          )}

          {/* Grouped Permission Checkbox Grid */}
          <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
            {Object.entries(groupedPermissions).map(([areaKey, group]) => {
              const allChecked = group.permissions.every((p) =>
                isSuperAdmin || selectedPermissions.includes(p)
              );
              const someChecked = group.permissions.some((p) =>
                isSuperAdmin || selectedPermissions.includes(p)
              );

              return (
                <div
                  key={areaKey}
                  className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      {group.label}
                    </span>
                    {!isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => handleToggleGroup(group.permissions)}
                        className="text-[11px] font-semibold text-slate-900 underline hover:text-slate-700"
                      >
                        {allChecked ? 'Deselect All' : 'Select All'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {group.permissions.map((perm) => {
                      const isChecked = isSuperAdmin || selectedPermissions.includes(perm);
                      return (
                        <label
                          key={perm}
                          className={`flex items-center space-x-2 p-2 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                            isChecked
                              ? 'bg-white border-slate-900 text-slate-900 shadow-none'
                              : 'bg-slate-100/60 border-slate-200 text-slate-500 hover:bg-white'
                          } ${isSuperAdmin ? 'cursor-not-allowed opacity-80' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleTogglePermission(perm)}
                            disabled={isSuperAdmin}
                            className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                          />
                          <span className="font-mono text-[11px] truncate" title={perm}>
                            {perm}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Modal Footer */}
          <div className="flex justify-between items-center pt-4 border-t border-slate-200">
            <span className="text-xs text-slate-500">
              {isSuperAdmin
                ? 'All permissions active (Super Admin)'
                : `${selectedPermissions.length} permissions assigned`}
            </span>
            <div className="flex space-x-3">
              <Button type="button" variant="secondary" onClick={onClose}>
                {isSuperAdmin ? 'Close' : 'Cancel'}
              </Button>
              {!isSuperAdmin && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleSaveClick}
                  disabled={!hasChanges || isSubmitting}
                >
                  Save Permissions
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* Confirmation Dialog with Detailed Diff Summary */}
      <ConfirmDialog
        isOpen={showConfirmDiff}
        onClose={() => setShowConfirmDiff(false)}
        onConfirm={handleConfirmSave}
        title={`Apply Permission Changes to ${role?.name}?`}
        variant={removed.length > 0 ? 'danger' : 'primary'}
        confirmLabel={isSubmitting ? 'Updating...' : 'Confirm & Apply'}
        message={
          <div className="space-y-3 text-left">
            <p className="text-sm text-slate-700">
              Please review the permission changes for <span className="font-semibold">{role?.name}</span>. These modifications take effect on the user's very next request without requiring re-login.
            </p>

            {added.length > 0 && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                <span className="font-bold block mb-1">Adding ({added.length}):</span>
                <span className="font-mono">{added.join(', ')}</span>
              </div>
            )}

            {removed.length > 0 && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
                <span className="font-bold block mb-1">Removing ({removed.length}):</span>
                <span className="font-mono">{removed.join(', ')}</span>
                <div className="mt-2 text-rose-800 font-semibold flex items-center">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
                  Caution: Removing permissions will immediately hide associated sections and prevent access for all users with this role!
                </div>
              </div>
            )}
          </div>
        }
      />
    </>
  );
};

export default RolePermissionsModal;
