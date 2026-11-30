import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Archive, Search, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import PlanFormModal from './PlanFormModal.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export const PlansPage = () => {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canManage = hasPermission('subscriptions:manage');

  // Filters & Pagination State
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('all');
  const [fiscalYearFilter, setFiscalYearFilter] = useState('');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [planToRetire, setPlanToRetire] = useState(null);
  const [isRetiring, setIsRetiring] = useState(false);

  // Query plans
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['subscription-plans', { page, limit, search, isActiveFilter, fiscalYearFilter }],
    queryFn: async () => {
      const params = { page, limit };
      if (search.trim()) params.search = search.trim();
      if (isActiveFilter !== 'all') params.isActive = isActiveFilter;
      if (fiscalYearFilter.trim()) params.fiscalYear = fiscalYearFilter.trim();

      const res = await api.get('/subscription-plans', { params });
      return res.data;
    }
  });

  const plans = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit: 20, totalPages: 1 };

  const handleRetire = async () => {
    if (!planToRetire) return;
    setIsRetiring(true);
    try {
      await api.put(`/subscription-plans/${planToRetire._id}`, { isActive: false });
      showToast('Subscription plan retired successfully', 'success');
      setPlanToRetire(null);
      queryClient.invalidateQueries(['subscription-plans']);
    } catch (err) {
      showToast(err.message || 'Failed to retire plan', 'error');
    } finally {
      setIsRetiring(false);
    }
  };

  const columns = [
    {
      header: 'Plan Title',
      accessor: 'title',
      cellClassName: 'font-medium text-slate-900'
    },
    {
      header: 'Fiscal Year',
      accessor: 'fiscalYear'
    },
    {
      header: 'Amount Payable',
      accessor: (row) => formatCurrency(row.amountPayable),
      align: 'right'
    },
    {
      header: 'Duration',
      accessor: (row) => `${formatDate(row.startDate)} - ${formatDate(row.endDate)}`
    },
    {
      header: 'Cycle',
      accessor: 'cycle'
    },
    {
      header: 'Status',
      accessor: (row) => (
        <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />
      )
    },
    {
      header: 'Actions',
      align: 'center',
      render: (_, row) => (
        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {canManage && (
            <>
              <Button
                variant="ghost"
                size="sm"
                icon={Edit2}
                onClick={() => {
                  setSelectedPlan(row);
                  setIsFormOpen(true);
                }}
                title="Edit Plan"
                className="text-slate-600 hover:text-slate-900"
              >
                Edit
              </Button>
              {row.isActive && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Archive}
                  onClick={() => setPlanToRetire(row)}
                  title="Retire Plan"
                  className="text-amber-700 hover:text-amber-800 hover:bg-amber-50"
                >
                  Retire
                </Button>
              )}
            </>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Back button & Header */}
      <div className="flex items-center gap-2 mb-2">
        <Link
          to="/admin/subscriptions"
          className="inline-flex items-center text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" />
          Back to Subscriptions
        </Link>
      </div>

      <PageHeader
        title="Subscription Plans"
        subtitle={meta.total ? `${meta.total} plan${meta.total === 1 ? '' : 's'} configured` : 'Manage master membership dues tiers, billing cycles, and fee schedules.'}
        actions={
          canManage && (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => {
                setSelectedPlan(null);
                setIsFormOpen(true);
              }}
            >
              Create plan
            </Button>
          )
        }
      />

      {isError && (
        <ErrorState error={error} onRetry={refetch} />
      )}

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <div className="w-full sm:w-64">
          <Input
            icon={Search}
            placeholder="Search plans by title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="w-40">
          <Select
            value={isActiveFilter}
            onChange={(e) => {
              setIsActiveFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'true', label: 'Active Only' },
              { value: 'false', label: 'Retired Only' }
            ]}
          />
        </div>

        <div className="w-40">
          <Input
            placeholder="Filter fiscal year (e.g. 2026-27)"
            value={fiscalYearFilter}
            onChange={(e) => {
              setFiscalYearFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Plans Data Table */}
      <DataTable
        columns={columns}
        data={plans}
        isLoading={isLoading}
        emptyMessage="No subscription plans yet"
        emptySubtext="Get started by creating your first membership fee structure."
        isFiltered={Boolean(search.trim() || isActiveFilter !== 'all' || fiscalYearFilter.trim())}
        noResultsMessage="No matching subscription plans found"
        noResultsSubtext="No subscription plans match your active filters. Try adjusting your search."
        onClearFilters={() => {
          setSearch('');
          setIsActiveFilter('all');
          setFiscalYearFilter('');
          setPage(1);
        }}
        emptyAction={
          canManage && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setSelectedPlan(null);
                setIsFormOpen(true);
              }}
            >
              Create plan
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

      {/* Create / Edit Plan Modal */}
      {isFormOpen && (
        <PlanFormModal
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setSelectedPlan(null);
          }}
          plan={selectedPlan}
          onSuccess={() => {
            queryClient.invalidateQueries(['subscription-plans']);
          }}
        />
      )}

      {/* Retire Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(planToRetire)}
        onClose={() => setPlanToRetire(null)}
        onConfirm={handleRetire}
        title="Retire Subscription Plan"
        message={`Are you sure you want to retire "${planToRetire?.title}"? Once retired, it cannot be assigned to new members. Existing subscriptions and past payment receipts will not be affected.`}
        confirmText="Retire Plan"
        variant="warning"
        isLoading={isRetiring}
      />
    </div>
  );
};

export default PlansPage;
