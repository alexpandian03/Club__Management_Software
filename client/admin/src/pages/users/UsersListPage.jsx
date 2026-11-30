import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import UserCreateModal from './UserCreateModal.jsx';
import UserEditModal from './UserEditModal.jsx';
import UserResetPasswordModal from './UserResetPasswordModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import {
  UserPlus,
  Search,
  Lock,
  Unlock,
  KeyRound,
  Edit2,
  Shield,
  AlertCircle,
  Clock,
  UserX,
  UserCheck
} from 'lucide-react';

export const UsersListPage = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  // Super Admin has users:manage; Club Admin has only users:read (read-only view)
  const canManage = hasPermission('users:manage');

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search & Pagination
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Modals & Dialogs
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [resettingUser, setResettingUser] = useState(null);
  const [unlockTarget, setUnlockTarget] = useState(null);
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivateLoading, setDeactivateLoading] = useState(false);
  const [reactivateTarget, setReactivateTarget] = useState(null);
  const [reactivateLoading, setReactivateLoading] = useState(false);

  // Fetch Roles list for mapping and modal dropdowns
  const fetchRoles = useCallback(async () => {
    try {
      const res = await api.get('/roles');
      setRoles(res.data?.data || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit,
        ...(search.trim() ? { search: search.trim() } : {})
      };

      const res = await api.get('/users', { params });
      setUsers(res.data?.data || []);
      const meta = res.data?.meta || {};
      setTotalPages(meta.totalPages || 1);
      setTotalItems(meta.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load user administration list.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleConfirmUnlock = async () => {
    if (!unlockTarget) return;
    setUnlockLoading(true);
    try {
      await api.post(`/users/${unlockTarget._id}/unlock`);
      toast.success(`Account for ${unlockTarget.email} unlocked successfully.`);
      setUnlockTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message || 'Failed to unlock account.');
    } finally {
      setUnlockLoading(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivateLoading(true);
    try {
      await api.put(`/users/${deactivateTarget._id}`, { isActive: false });
      toast.success(`User account ${deactivateTarget.email} deactivated successfully.`);
      setDeactivateTarget(null);
      fetchUsers();
    } catch (err) {
      const errCode = err.code || err.response?.data?.error?.code;
      if (errCode === 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN' || err.status === 422) {
        toast.error('Cannot deactivate or demote the last active Super Admin.');
      } else {
        toast.error(err.message || 'Failed to deactivate user account.');
      }
    } finally {
      setDeactivateLoading(false);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!reactivateTarget) return;
    setReactivateLoading(true);
    try {
      await api.put(`/users/${reactivateTarget._id}`, { isActive: true });
      toast.success(`User account ${reactivateTarget.email} reactivated successfully.`);
      setReactivateTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message || 'Failed to reactivate user account.');
    } finally {
      setReactivateLoading(false);
    }
  };

  const isUserLocked = (user) => {
    if (!user) return false;
    if (user.lockoutUntil && new Date(user.lockoutUntil) > new Date()) {
      return true;
    }
    return (user.failedLoginAttempts || 0) >= 5;
  };

  const columns = [
    {
      header: 'Administrative User',
      accessor: 'email',
      render: (_, row) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900 font-mono text-sm">{row.email}</span>
          {row.memberId ? (
            <span className="text-xs text-slate-500">
              Linked: {row.memberId.firstName ? `${row.memberId.firstName} ${row.memberId.lastName}` : (row.memberId.name || 'Member')}
            </span>
          ) : (
            <span className="text-xs text-slate-400">System Account</span>
          )}
        </div>
      )
    },
    {
      header: 'Role',
      accessor: 'roleId',
      render: (_, row) => {
        const roleName = row.roleId?.name || row.role?.name || 'Assigned Role';
        return (
          <span className="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
            <Shield className="w-3 h-3 mr-1" />
            {roleName}
          </span>
        );
      }
    },
    {
      header: 'Status',
      accessor: 'isActive',
      render: (_, row) => (
        <div className="flex flex-col space-y-1">
          <StatusBadge status={row.isActive ? 'Active' : 'Deactivated'} />
          {isUserLocked(row) && (
            <span className="inline-flex items-center text-[10px] font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
              <Lock className="w-2.5 h-2.5 mr-1" />
              Locked Out
            </span>
          )}
          {row.mustChangePassword && (
            <span className="inline-flex items-center text-[10px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
              <Clock className="w-2.5 h-2.5 mr-1" />
              Reset Required
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Security Flags',
      accessor: 'failedLoginAttempts',
      render: (_, row) => {
        const attempts = row.failedLoginAttempts || 0;
        return (
          <div className="text-xs text-slate-600">
            <span>Failed logins: {attempts}</span>
            {row.lockoutUntil && (
              <span className="block text-[11px] text-slate-400">
                Until: {new Date(row.lockoutUntil).toLocaleTimeString()}
              </span>
            )}
          </div>
        );
      }
    },
    ...(canManage
      ? [
          {
            header: 'Actions',
            accessor: '_id',
            align: 'right',
            render: (_, row) => {
              const locked = isUserLocked(row);
              return (
                <div className="flex items-center justify-end space-x-1.5">
                  {locked && (
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => setUnlockTarget(row)}
                      className="text-amber-700 hover:text-amber-800"
                      icon={<Unlock className="w-3 h-3" />}
                    >
                      Unlock
                    </Button>
                  )}

                  {row.isActive ? (
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => setDeactivateTarget(row)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      icon={<UserX className="w-3 h-3" />}
                    >
                      Deactivate
                    </Button>
                  ) : (
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => setReactivateTarget(row)}
                      className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                      icon={<UserCheck className="w-3 h-3" />}
                    >
                      Reactivate
                    </Button>
                  )}

                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => setResettingUser(row)}
                    icon={<KeyRound className="w-3 h-3" />}
                  >
                    Reset Pwd
                  </Button>

                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => setEditingUser(row)}
                    icon={<Edit2 className="w-3 h-3" />}
                  >
                    Edit
                  </Button>
                </div>
              );
            }
          }
        ]
      : [])
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Administrative Users"
        subtitle={
          totalItems
            ? `${totalItems} administrative user${totalItems === 1 ? '' : 's'} registered`
            : 'Manage administrative accounts, role assignments, security lockouts, and credentials.'
        }
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsCreateOpen(true)}
              icon={<UserPlus className="w-4 h-4" />}
            >
              Create user
            </Button>
          )
        }
      />

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search users by email address..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
            aria-label="Search users"
          />
        </div>

        {!canManage && (
          <span className="text-xs text-slate-500 italic">
            Read-only mode (Users administration requires Super Admin access)
          </span>
        )}

        {search.trim() && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setPage(1);
            }}
          >
            Clear search
          </Button>
        )}
      </div>

      {/* Users Table */}
      <DataTable
        columns={columns}
        data={Array.isArray(users) ? users : []}
        isLoading={loading}
        isError={Boolean(error)}
        errorMessage={error}
        onRetry={fetchUsers}
        emptyMessage="No administrative users found"
        emptySubtext="Administrative accounts created by Super Admin will appear here."
        isFiltered={Boolean(search.trim())}
        noResultsMessage="No matching users found"
        noResultsSubtext="No administrative users match your search query."
        onClearFilters={() => {
          setSearch('');
          setPage(1);
        }}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          pageSize={limit}
        />
      )}

      {/* Create User Modal */}
      {isCreateOpen && (
        <UserCreateModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          roles={roles}
          onSuccess={fetchUsers}
        />
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <UserEditModal
          isOpen={Boolean(editingUser)}
          onClose={() => setEditingUser(null)}
          user={editingUser}
          roles={roles}
          onSuccess={fetchUsers}
        />
      )}

      {/* Reset Password Modal */}
      {resettingUser && (
        <UserResetPasswordModal
          isOpen={Boolean(resettingUser)}
          onClose={() => setResettingUser(null)}
          user={resettingUser}
          onSuccess={fetchUsers}
        />
      )}

      {/* Unlock Account Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(unlockTarget)}
        onClose={() => setUnlockTarget(null)}
        onConfirm={handleConfirmUnlock}
        title="Unlock User Account"
        message={`Are you sure you want to unlock ${unlockTarget?.email}? This will immediately clear all failed login attempts and lift the temporary security lockout.`}
        confirmLabel={unlockLoading ? 'Unlocking...' : 'Unlock Account'}
        variant="primary"
      />

      {/* Deactivate User Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleConfirmDeactivate}
        title="Deactivate User Account"
        message={`Are you sure you want to deactivate ${deactivateTarget?.email}? All active sessions and refresh tokens will be revoked immediately.`}
        confirmLabel={deactivateLoading ? 'Deactivating...' : 'Deactivate Account'}
        variant="danger"
      />

      {/* Reactivate User Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reactivateTarget)}
        onClose={() => setReactivateTarget(null)}
        onConfirm={handleConfirmReactivate}
        title="Reactivate User Account"
        message={`Are you sure you want to reactivate ${reactivateTarget?.email}? This will restore access to the admin portal.`}
        confirmLabel={reactivateLoading ? 'Reactivating...' : 'Reactivate Account'}
        variant="primary"
      />
    </div>
  );
};

export default UsersListPage;
