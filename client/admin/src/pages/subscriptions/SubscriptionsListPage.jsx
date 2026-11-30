import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Settings, Eye, Clock, CreditCard } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import AssignPlanModal from './AssignPlanModal.jsx';
import SubscriptionDetailDrawer from './SubscriptionDetailDrawer.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Partial', label: 'Partial' },
  { value: 'Active', label: 'Active' },
  { value: 'Expired', label: 'Expired' },
  { value: 'Inactive', label: 'Inactive' }
];

export const SubscriptionsListPage = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('subscriptions:manage');

  // Filters & Pagination State
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const [fiscalYearFilter, setFiscalYearFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [overdueFilter, setOverdueFilter] = useState('');

  // Modals / Drawers
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);

  // 1. Fetch available plans for dropdown
  const { data: plansData } = useQuery({
    queryKey: ['filter-subscription-plans'],
    queryFn: async () => {
      const res = await api.get('/subscription-plans', { params: { limit: 100 } });
      return res.data?.data || [];
    }
  });

  const availablePlans = plansData || [];

  // 2. Fetch subscriptions with server-side filters
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'subscriptions',
      { page, limit, statusFilter, fiscalYearFilter, planFilter, overdueFilter }
    ],
    queryFn: async () => {
      const params = { page, limit };
      if (statusFilter) params.status = statusFilter;
      if (fiscalYearFilter.trim()) params.fiscalYear = fiscalYearFilter.trim();
      if (planFilter) params.planId = planFilter;
      if (overdueFilter === 'true') params.overdue = 'true';
      if (overdueFilter === 'false') params.overdue = 'false';

      const res = await api.get('/subscriptions', { params });
      return res.data;
    }
  });

  const subscriptions = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit: 20, totalPages: 1 };

  const columns = [
    {
      header: 'Member',
      accessor: (row) => `${row.member?.firstName || ''} ${row.member?.lastName || ''}`.trim() || 'Unknown',
      cellClassName: 'font-medium text-slate-900'
    },
    {
      header: 'Plan',
      accessor: 'title'
    },
    {
      header: 'Payable',
      accessor: (row) => formatCurrency(row.amountPayable),
      align: 'right'
    },
    {
      header: 'Paid',
      accessor: (row) => formatCurrency(row.amountPaid),
      align: 'right'
    },
    {
      header: 'Balance',
      accessor: (row) => formatCurrency(row.balance),
      align: 'right'
    },
    {
      header: 'Status',
      accessor: (row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Due Date',
      render: (_, row) => (
        <div className="flex items-center gap-1.5">
          <span>{row.dueDate ? formatDate(row.dueDate) : '-'}</span>
          {row.isOverdue && (
            <span
              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700"
              title="Payment is past due date"
            >
              <Clock className="w-3 h-3 mr-0.5" /> Overdue
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Actions',
      align: 'center',
      render: (_, row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={Eye}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedSubscriptionId(row._id);
          }}
          title="View Subscription"
          className="text-slate-600 hover:text-slate-900"
        >
          View
        </Button>
      )
    }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Subscriptions & Dues"
        subtitle={meta.total ? `${meta.total} subscription commitment${meta.total === 1 ? '' : 's'} recorded` : 'Track member fee commitments, real-time dynamic balances, and payment collections.'}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/admin/subscriptions/plans">
              <Button variant="secondary" icon={canManage ? Settings : Eye}>
                {canManage ? 'Manage plans' : 'View plans'}
              </Button>
            </Link>
            {canManage && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => setIsAssignModalOpen(true)}
              >
                Assign Plan
              </Button>
            )}
          </div>
        }
      />

      {isError && (
        <ErrorState error={error} onRetry={refetch} />
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <div className="w-40">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={STATUS_OPTIONS}
            aria-label="Filter by status"
          />
        </div>

        <div className="w-56">
          <Select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Plans' },
              ...availablePlans.map((p) => ({ value: p._id, label: p.title }))
            ]}
            aria-label="Filter by plan"
          />
        </div>

        <div className="w-36">
          <Input
            placeholder="Fiscal Year"
            value={fiscalYearFilter}
            onChange={(e) => {
              setFiscalYearFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by fiscal year"
          />
        </div>

        <div className="w-40">
          <Select
            value={overdueFilter}
            onChange={(e) => {
              setOverdueFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Due Status' },
              { value: 'true', label: 'Overdue Only' },
              { value: 'false', label: 'On Schedule' }
            ]}
            aria-label="Filter by due status"
          />
        </div>

        {(statusFilter || fiscalYearFilter.trim() || planFilter || overdueFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter('');
              setFiscalYearFilter('');
              setPlanFilter('');
              setOverdueFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Subscriptions Table */}
      <DataTable
        columns={columns}
        data={subscriptions}
        isLoading={isLoading}
        onRowClick={(row) => setSelectedSubscriptionId(row._id)}
        emptyMessage="No subscriptions yet"
        emptySubtext="Assign active members to subscription plans to begin tracking fee commitments and collections."
        isFiltered={Boolean(statusFilter || fiscalYearFilter.trim() || planFilter || overdueFilter)}
        noResultsMessage="No matching subscriptions found"
        noResultsSubtext="No member subscriptions match your active filters. Try clearing your filters."
        onClearFilters={() => {
          setStatusFilter('');
          setFiscalYearFilter('');
          setPlanFilter('');
          setOverdueFilter('');
          setPage(1);
        }}
        emptyAction={
          canManage && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => setIsAssignModalOpen(true)}
            >
              Assign Plan
            </Button>
          )
        }
      />

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={meta.totalPages}
          onPageChange={setPage}
          totalItems={meta.total}
          itemsPerPage={limit}
        />
      )}

      {/* Assign Plan Modal */}
      {isAssignModalOpen && (
        <AssignPlanModal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      {/* Subscription Detail Drawer */}
      {selectedSubscriptionId && (
        <SubscriptionDetailDrawer
          isOpen={Boolean(selectedSubscriptionId)}
          onClose={() => setSelectedSubscriptionId(null)}
          subscriptionId={selectedSubscriptionId}
        />
      )}
    </div>
  );
};

export default SubscriptionsListPage;
