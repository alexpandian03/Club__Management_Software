import React, { useState, useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Plus,
  Download
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import MemberFormModal from './MemberFormModal.jsx';
import MemberDetailDrawer from './MemberDetailDrawer.jsx';
import DeactivateModal from './DeactivateModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApiQuery } from '../../hooks/useApi.js';
import api from '../../services/api.js';
import { formatPhoneNumber } from '../../utils/formatters.js';

const STATUS_TABS = [
  { key: 'Active', label: 'Active' },
  { key: 'Deactivated', label: 'Deactivated' },
  { key: '', label: 'All' }
];

export const MembersListPage = () => {
  const { hasPermission } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('members:manage');
  const canExport = hasPermission('members:export');

  // Search & Filters State - Active by default per requirement 3
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [membershipTypeFilter, setMembershipTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 20;

  // Debounce search input by 350ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Modals & Drawer State
  const [selectedMember, setSelectedMember] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState(null);
  const [memberToDeactivate, setMemberToDeactivate] = useState(null);
  const [memberToReactivate, setMemberToReactivate] = useState(null);
  const [isReactivating, setIsReactivating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Fetch Members List
  const queryParams = useMemo(() => {
    const params = { page, limit };
    if (debouncedSearch) params.search = debouncedSearch;
    if (statusFilter) params.status = statusFilter;
    if (membershipTypeFilter) params.membershipType = membershipTypeFilter;
    return params;
  }, [page, limit, debouncedSearch, statusFilter, membershipTypeFilter]);

  const {
    data: membersResponse,
    isLoading,
    isError,
    error,
    refetch
  } = useApiQuery(
    ['members-list', queryParams],
    async () => {
      const res = await api.get('/members', { params: queryParams });
      return res.data;
    },
    {
      staleTime: 30 * 1000
    }
  );

  // Requirement 2: Real number of ACTIVE members from API
  const { data: activeCountResponse } = useApiQuery(
    ['members-active-count'],
    async () => {
      const res = await api.get('/members', { params: { status: 'Active', limit: 1 } });
      return res.data;
    },
    {
      staleTime: 30 * 1000
    }
  );

  const members = membersResponse?.data || [];
  const meta = membersResponse?.meta || { total: 0, page: 1, limit: 20, totalPages: 1 };

  const activeMembersCount =
    membersResponse?.meta?.activeCount ??
    activeCountResponse?.meta?.total ??
    (statusFilter === 'Active' && !debouncedSearch && !membershipTypeFilter
      ? (meta.total || 0)
      : (meta.total ?? 0));

  // Handlers for Drawer & Modals
  const handleViewMember = (member) => {
    setSelectedMember(member);
    setIsDetailDrawerOpen(true);
  };

  const handleCreateMember = () => {
    setMemberToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleEditMember = (member) => {
    setMemberToEdit(member);
    setIsFormModalOpen(true);
  };

  const handleDeactivateClick = (member) => {
    setMemberToDeactivate(member);
  };

  const handleReactivateClick = (member) => {
    setMemberToReactivate(member);
  };

  const handleConfirmReactivate = async () => {
    if (!memberToReactivate) return;
    setIsReactivating(true);

    try {
      await api.post(`/members/${memberToReactivate._id}/reactivate`);

      addToast({
        type: 'success',
        title: 'Member Reactivated',
        message: `${memberToReactivate.firstName} ${memberToReactivate.lastName} has been restored to Active status.`
      });

      setMemberToReactivate(null);
      queryClient.invalidateQueries({ queryKey: ['members-active-count'] });
      refetch();

      if (selectedMember?._id === memberToReactivate._id) {
        setSelectedMember((prev) => ({ ...prev, status: 'Active', reactivatedAt: new Date().toISOString() }));
      }
    } catch (err) {
      if (err.code === 'MEMBER_NOT_DEACTIVATED' || err.status === 422) {
        addToast({
          type: 'error',
          title: 'Action Rejected',
          message: 'This member is already active and cannot be reactivated.'
        });
      } else {
        addToast({
          type: 'error',
          title: 'Reactivation Failed',
          message: err.message || 'Failed to reactivate member.'
        });
      }
    } finally {
      setIsReactivating(false);
    }
  };

  // Export CSV Handler
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const exportParams = {};
      if (debouncedSearch) exportParams.search = debouncedSearch;
      if (statusFilter) exportParams.status = statusFilter;
      if (membershipTypeFilter) exportParams.membershipType = membershipTypeFilter;

      const response = await api.get('/members/export', {
        params: exportParams,
        responseType: 'blob'
      });

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `members-export-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      addToast({
        type: 'success',
        title: 'CSV Export Complete',
        message: 'Member directory exported successfully.'
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Export Failed',
        message: err.status === 403
          ? 'You do not have permission to export the member roster.'
          : err.message || 'Failed to generate CSV export.'
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Table Columns Definition per PDF Page 2
  const columns = [
    {
      header: 'Member',
      key: 'name',
      render: (_, row) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          {row.profilePhotoUrl ? (
            <img
              src={row.profilePhotoUrl}
              alt=""
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-semibold text-xs shrink-0 select-none">
              {row.firstName?.[0]}{row.lastName?.[0]}
            </div>
          )}
          <div className="min-w-0">
            <span className="font-semibold text-slate-900 block truncate">
              {row.title ? `${row.title} ` : ''}{row.firstName} {row.lastName}
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              {row.email || row.clubRole || 'General Member'}
            </span>
          </div>
        </div>
      )
    },
    {
      header: 'Phone',
      key: 'phone',
      accessor: 'phone',
      render: (val) => (
        <span className="font-mono text-slate-700 whitespace-nowrap text-xs">
          {formatPhoneNumber(val) || '-'}
        </span>
      )
    },
    {
      header: 'Classification',
      key: 'businessClassification',
      accessor: 'businessClassification',
      render: (val, row) => (
        <div className="min-w-[130px] truncate text-xs">
          <span className="text-slate-800 block truncate">{val || '-'}</span>
          {row.businessName && (
            <span className="text-[11px] text-slate-500 block truncate">{row.businessName}</span>
          )}
        </div>
      )
    },
    {
      header: 'Type',
      key: 'membershipType',
      accessor: 'membershipType',
      render: (val) => (
        <span className="text-slate-700 whitespace-nowrap text-xs">
          {val || 'Regular'}
        </span>
      )
    },
    {
      header: 'Status',
      key: 'status',
      accessor: 'status',
      align: 'center',
      render: (val) => <StatusBadge status={val} />
    },
    {
      header: 'Website',
      key: 'isApprovedForWebsite',
      accessor: 'isApprovedForWebsite',
      align: 'center',
      render: (val, row) => (
        <StatusBadge status={row.status === 'Deactivated' ? 'Hidden' : val ? 'Public' : 'Private'} />
      )
    },
    {
      header: 'Actions',
      key: 'actions',
      align: 'right',
      render: (_, row) => (
        <div
          className="flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleViewMember(row)}
            className="text-slate-900 underline hover:text-slate-700 font-medium text-xs focus:outline-none"
            aria-label="View member"
            title="View member profile"
          >
            View
          </button>

          {canManage && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => handleEditMember(row)}
                title="Edit member"
                aria-label="Edit member"
              >
                Edit
              </Button>

              {row.status === 'Deactivated' ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => handleReactivateClick(row)}
                  className="text-emerald-700 hover:text-emerald-800"
                  title="Reactivate member"
                  aria-label="Reactivate member"
                >
                  Reactivate
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => handleDeactivateClick(row)}
                  className="text-red-600 hover:text-red-700"
                  title="Deactivate member"
                  aria-label="Deactivate member"
                >
                  Deactivate
                </Button>
              )}
            </div>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Page Header with Real ACTIVE Member Count */}
      <PageHeader
        title="Members"
        subtitle={`${activeMembersCount} active member${activeMembersCount === 1 ? '' : 's'}`}
        actions={
          <div className="flex items-center gap-2.5">
            {canExport && (
              <Button
                variant="secondary"
                icon={Download}
                onClick={handleExportCSV}
                isLoading={isExporting}
                disabled={isExporting || isLoading}
              >
                Export CSV
              </Button>
            )}

            {canManage && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={handleCreateMember}
                aria-label="Register Member"
              >
                Add member
              </Button>
            )}
          </div>
        }
      />

      {/* Status Filter Tabs per requirement 3 */}
      <div className="flex border-b border-slate-200 space-x-1 bg-white px-4 pt-2 rounded-t-xl" role="tablist">
        {STATUS_TABS.map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter Row: Search box and two selects */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, phone, email, or classification..."
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-300 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
            aria-label="Search members"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors"
            aria-label="Filter by status"
          >
            <option value="Active">Active</option>
            <option value="Deactivated">Deactivated</option>
            <option value="">All statuses</option>
          </select>

          <select
            value={membershipTypeFilter}
            onChange={(e) => {
              setMembershipTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors"
            aria-label="Filter by membership type"
          >
            <option value="">All types</option>
            <option value="Regular">Regular</option>
            <option value="Charter">Charter</option>
            <option value="Life">Life</option>
            <option value="Honorary">Honorary</option>
            <option value="Associate">Associate</option>
          </select>

          {(searchTerm || statusFilter !== 'Active' || membershipTypeFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('Active');
                setMembershipTypeFilter('');
                setPage(1);
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Main Table Card */}
      {isError ? (
        <ErrorState
          title="Failed to Load Member Directory"
          message={error?.message || 'An error occurred while fetching members from the server.'}
          onRetry={refetch}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-none">
          <DataTable
            columns={columns}
            data={members}
            isLoading={isLoading}
            rowClassName={(row) => (row.status === 'Deactivated' ? 'opacity-60 bg-slate-50/60' : '')}
            emptyMessage={
              debouncedSearch || statusFilter !== 'Active' || membershipTypeFilter
                ? 'No matching members found'
                : 'No members registered yet'
            }
            emptySubtext={
              debouncedSearch || statusFilter !== 'Active' || membershipTypeFilter
                ? 'Try adjusting your search criteria or clear active filters.'
                : 'Get started by registering the first club member.'
            }
            emptyAction={
              canManage && !debouncedSearch && statusFilter === 'Active' && !membershipTypeFilter ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={handleCreateMember}
                >
                  Register First Member
                </Button>
              ) : null
            }
            onRowClick={handleViewMember}
            className="border-0 rounded-none"
          />

          {meta.total > 0 && (
            <Pagination
              page={page}
              limit={limit}
              total={meta.total}
              itemLabel="members"
              onPageChange={(newPage) => setPage(newPage)}
            />
          )}
        </div>
      )}

      {/* Member Form Modal (Create / Edit) */}
      {isFormModalOpen && (
        <MemberFormModal
          isOpen={isFormModalOpen}
          onClose={() => {
            setIsFormModalOpen(false);
            setMemberToEdit(null);
          }}
          member={memberToEdit}
          onSuccess={() => {
            setIsFormModalOpen(false);
            setMemberToEdit(null);
            refetch();
          }}
        />
      )}

      {/* Member Detail Drawer */}
      {isDetailDrawerOpen && selectedMember && (
        <MemberDetailDrawer
          isOpen={isDetailDrawerOpen}
          onClose={() => {
            setIsDetailDrawerOpen(false);
            setSelectedMember(null);
          }}
          member={selectedMember}
          onEdit={(m) => {
            setIsDetailDrawerOpen(false);
            handleEditMember(m);
          }}
          onDeactivate={(m) => {
            setIsDetailDrawerOpen(false);
            handleDeactivateClick(m);
          }}
          onReactivate={(m) => {
            setIsDetailDrawerOpen(false);
            handleReactivateClick(m);
          }}
        />
      )}

      {/* Deactivate Reason Modal */}
      {memberToDeactivate && (
        <DeactivateModal
          isOpen={Boolean(memberToDeactivate)}
          member={memberToDeactivate}
          onClose={() => setMemberToDeactivate(null)}
          onSuccess={() => {
            setMemberToDeactivate(null);
            queryClient.invalidateQueries({ queryKey: ['members-active-count'] });
            refetch();
          }}
        />
      )}

      {/* Reactivate Confirmation Dialog */}
      {memberToReactivate && (
        <ConfirmDialog
          isOpen={Boolean(memberToReactivate)}
          title="Reactivate Member"
          message={`Are you sure you want to restore ${memberToReactivate.firstName} ${memberToReactivate.lastName} to Active status? This will permit them to participate in club meetings and receive public recognition.`}
          confirmLabel="Reactivate Member"
          variant="warning"
          isLoading={isReactivating}
          onConfirm={handleConfirmReactivate}
          onClose={() => setMemberToReactivate(null)}
        />
      )}
    </div>
  );
};

export default MembersListPage;
