import React, { useState, useEffect, useCallback, useMemo } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Button from '../../components/common/Button.jsx';
import RolePermissionsModal from './RolePermissionsModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { Shield, Lock, Settings2, KeyRound } from 'lucide-react';

export const RolesListPage = () => {
  const { hasPermission } = useAuth();
  // Viewing roles requires roles:read; updating requires users:manage
  const canManage = hasPermission('users:manage');

  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/roles');
      setRoles(res.data?.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load roles catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  // Dynamically assemble the system permission catalog from all returned roles
  const allPermissionsCatalog = useMemo(() => {
    const permSet = new Set();
    roles.forEach((r) => {
      if (Array.isArray(r.permissions)) {
        r.permissions.forEach((p) => {
          if (p && p !== '*') {
            permSet.add(p);
          }
        });
      }
    });
    return Array.from(permSet).sort();
  }, [roles]);

  const columns = [
    {
      header: 'Role Name',
      accessor: 'name',
      render: (_, row) => {
        const isSuperAdmin = row.name === 'Super Admin';
        return (
          <div className="flex items-center space-x-2">
            {isSuperAdmin ? (
              <span className="p-1.5 bg-slate-100 text-slate-700 rounded-lg" title="Immutable Super Admin">
                <Lock className="w-4 h-4 text-slate-600" />
              </span>
            ) : (
              <span className="p-1.5 bg-slate-100 text-slate-700 rounded-lg">
                <Shield className="w-4 h-4" />
              </span>
            )}
            <div>
              <span className="font-semibold text-slate-900 block">{row.name}</span>
              {row.isSystemRole && (
                <span className="text-[11px] text-slate-500">System Defined Role</span>
              )}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Description',
      accessor: 'description',
      render: (_, row) => (
        <span className="text-xs text-slate-600">{row.description || '—'}</span>
      )
    },
    {
      header: 'Assigned Permissions',
      accessor: 'permissions',
      render: (_, row) => {
        const isSuperAdmin = row.name === 'Super Admin';
        const count = Array.isArray(row.permissions) ? row.permissions.length : 0;
        return (
          <span className="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            {isSuperAdmin ? 'Full Access (*)' : `${count} permissions`}
          </span>
        );
      }
    },
    {
      header: 'Actions',
      accessor: '_id',
      align: 'right',
      render: (_, row) => {
        const isSuperAdmin = row.name === 'Super Admin';
        return (
          <Button
            size="xs"
            variant="secondary"
            onClick={() => setSelectedRole(row)}
            icon={isSuperAdmin ? <Lock className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
          >
            {isSuperAdmin ? 'View Details' : canManage ? 'Manage Permissions' : 'View Permissions'}
          </Button>
        );
      }
    }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Role Governance"
        subtitle={roles.length ? `${roles.length} administrative role${roles.length === 1 ? '' : 's'} defined` : 'Review standard club administration roles and configure granular system permissions.'}
      />

      {/* Roles Table */}
      <DataTable
        columns={columns}
        data={Array.isArray(roles) ? roles : []}
        isLoading={loading}
        isError={Boolean(error)}
        errorMessage={error}
        onRetry={fetchRoles}
        emptyMessage="No roles registered in catalog"
        emptySubtext="Default system roles will appear here once seeded."
      />

      {/* Role Permissions Configuration Modal */}
      {selectedRole && (
        <RolePermissionsModal
          isOpen={Boolean(selectedRole)}
          onClose={() => setSelectedRole(null)}
          role={selectedRole}
          allPermissionsCatalog={allPermissionsCatalog}
          onSuccess={fetchRoles}
        />
      )}
    </div>
  );
};

export default RolesListPage;
