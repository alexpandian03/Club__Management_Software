import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  RotateCcw,
  Edit2,
  FileText,
  BarChart3,
  Lock,
  ExternalLink,
  ShieldAlert,
  FolderOpen
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ForbiddenPage from '../ForbiddenPage.jsx';
import { TransactionFormModal } from './TransactionFormModal.jsx';
import { TransactionEditModal } from './TransactionEditModal.jsx';
import { ReverseConfirmModal } from './ReverseConfirmModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import {
  ALL_CATEGORIES_WITH_SUBSCRIPTION,
  PAYMENT_MODES
} from '../../constants/transactionCategories.js';

export const LedgerListPage = () => {
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const isProjectManager =
    user?.roleName === 'Project Manager' ||
    (hasPermission('project_expense_create') && !hasPermission('accounts:manage'));

  const relatedProjectIdParam = searchParams.get('relatedProjectId') || '';

  // Project Managers must have a relatedProjectId scoped to access the ledger
  if (isProjectManager && !relatedProjectIdParam) {
    return (
      <div className="p-6">
        <div className="max-w-md mx-auto text-center py-16 bg-white rounded-xl border border-slate-200 p-8 shadow-none">
          <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Project Scope Required</h2>
          <p className="text-xs text-slate-500 mt-2 mb-6 leading-relaxed">
            Project Managers may only access financial records scoped to an assigned project. Please open your project and click &quot;View transactions&quot; from the Finances tab.
          </p>
          <Link to="/admin/projects">
            <Button variant="primary">
              Go to Projects
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Permission gate: user must have accounts:read OR project_expense_create
  if (!hasPermission('accounts:read') && !hasPermission('project_expense_create')) {
    return <ForbiddenPage requiredPermission="accounts:read" />;
  }

  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [reversalFilter, setReversalFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [reversingTransaction, setReversingTransaction] = useState(null);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchInput(val);
    setPage(1);
    setSearchQuery(val);
  };

  const clearFilters = () => {
    setTypeFilter('');
    setCategoryFilter('');
    setPaymentModeFilter('');
    setReversalFilter('');
    setFromDate('');
    setToDate('');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  // Main transactions query
  const {
    data: transactionsData,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: [
      'accounts-transactions',
      page,
      limit,
      typeFilter,
      categoryFilter,
      paymentModeFilter,
      reversalFilter,
      fromDate,
      toDate,
      relatedProjectIdParam,
      searchQuery
    ],
    queryFn: async () => {
      const params = {
        page,
        limit
      };
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (paymentModeFilter) params.paymentMode = paymentModeFilter;
      if (reversalFilter) params.isReversal = reversalFilter;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      if (relatedProjectIdParam) params.relatedProjectId = relatedProjectIdParam;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const response = await api.get('/accounts/transactions', { params });
      const rawData = response.data?.data;
      const transactions = Array.isArray(rawData) ? rawData : (rawData?.transactions || []);
      const pagination = response.data?.meta || response.data?.pagination || rawData?.pagination || {};
      return { transactions, pagination };
    }
  });

  const transactions = transactionsData?.transactions || [];
  const pagination = transactionsData?.pagination || {};

  const handleTransactionMutationSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['accounts-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    if (relatedProjectIdParam) {
      queryClient.invalidateQueries({ queryKey: ['project-finances', relatedProjectIdParam] });
      queryClient.invalidateQueries({ queryKey: ['project-detail', relatedProjectIdParam] });
    }
    refetch();
  };

  // High density columns per DESIGN.md & PRD
  const columns = [
    {
      header: 'Date',
      accessor: 'transactionDate',
      width: '100px',
      render: (val) => (
        <span className="font-mono text-slate-700 whitespace-nowrap">
          {formatDate(val)}
        </span>
      )
    },
    {
      header: 'Type',
      accessor: 'type',
      width: '90px',
      render: (type) => (
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
            type === 'Income'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-red-100 text-red-800'
          }`}
        >
          {type}
        </span>
      )
    },
    {
      header: 'Category',
      accessor: 'category',
      width: '140px',
      render: (cat) => (
        <span className="font-medium text-slate-800 whitespace-nowrap">
          {cat}
        </span>
      )
    },
    {
      header: 'Description',
      accessor: 'description',
      render: (desc, row) => (
        <div className="max-w-[220px]">
          <span className="text-slate-800 line-clamp-1" title={desc}>
            {desc || '—'}
          </span>
          {row.receiptNumber && (
            <span className="text-[10px] font-mono text-slate-400 block">
              Rec: {row.receiptNumber}
            </span>
          )}
          {row.reversalVoucherNumber && (
            <span className="text-[10px] font-mono text-red-600 block">
              Voucher: {row.reversalVoucherNumber}
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Payer / Payee',
      accessor: 'payerPayee',
      render: (val) => (
        <span className="text-slate-700 truncate max-w-[130px] block" title={val}>
          {val || '—'}
        </span>
      )
    },
    {
      header: 'Linked Entity',
      render: (_, row) => {
        const projectTitle = row.relatedProjectId?.title || (typeof row.relatedProjectId === 'string' ? 'Project' : null);
        const meetingTitle = row.relatedMeetingId?.title || (typeof row.relatedMeetingId === 'string' ? 'Meeting' : null);
        const memberName = row.relatedMemberId
          ? `${row.relatedMemberId.firstName || ''} ${row.relatedMemberId.lastName || ''}`.trim() || 'Member'
          : null;

        return (
          <div className="flex flex-col gap-0.5 text-[11px]">
            {projectTitle && (
              <span className="text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200 inline-block truncate max-w-[140px]">
                {projectTitle}
              </span>
            )}
            {meetingTitle && (
              <span className="text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 inline-block truncate max-w-[140px]">
                {meetingTitle}
              </span>
            )}
            {memberName && (
              <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded inline-block truncate max-w-[140px]">
                {memberName}
              </span>
            )}
            {row.receiptDocumentUrl && (
              <a
                href={row.receiptDocumentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium mt-0.5"
                title="View receipt document"
              >
                <FileText className="w-3 h-3" />
                <span className="underline">Receipt Doc</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
            {!projectTitle && !meetingTitle && !memberName && !row.receiptDocumentUrl && (
              <span className="text-slate-400">—</span>
            )}
          </div>
        );
      }
    },
    {
      header: 'Flags',
      width: '110px',
      render: (_, row) => (
        <div className="flex flex-wrap gap-1">
          {row.isAutoGenerated && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-50 text-sky-700 border border-sky-200"
              title="Automatically generated by subscription payment"
            >
              Auto
            </span>
          )}
          {row.isReversal && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200"
              title={row.reversalReason ? `Reversal: ${row.reversalReason}` : 'Offsetting reversal entry'}
            >
              Reversal
            </span>
          )}
          {row.isReversed && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-50 text-red-700 border border-red-200"
              title="This transaction has been reversed"
            >
              Reversed
            </span>
          )}
          {!row.isAutoGenerated && !row.isReversal && !row.isReversed && (
            <span className="text-slate-400 text-[10px]">Normal</span>
          )}
        </div>
      )
    },
    {
      header: 'Amount',
      accessor: 'amount',
      align: 'right',
      width: '120px',
      render: (amount, row) => {
        const isPositive = row.type === 'Income' ? !row.isReversal : Boolean(row.isReversal);
        return (
          <span
            className={`font-mono font-semibold whitespace-nowrap ${
              isPositive ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {isPositive ? '+' : '-'} {formatCurrency(amount)}
          </span>
        );
      }
    },
    {
      header: 'Actions',
      align: 'center',
      width: '80px',
      render: (_, row) => {
        // Immutability: Auto-generated, reversals, and reversed rows cannot be modified or reversed
        const canManage = hasPermission('accounts:manage');
        const isEditable = !row.isAutoGenerated && !row.isReversal && !row.isReversed;

        if (!canManage) {
          return <span className="text-slate-300 text-xs">—</span>;
        }

        if (!isEditable) {
          return (
            <span
              className="text-slate-400 inline-flex items-center"
              title="Record is immutable (auto-generated, reversal, or already reversed)"
            >
              <Lock className="w-3.5 h-3.5" />
            </span>
          );
        }

        return (
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => setEditingTransaction(row)}
              className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Edit manual transaction details"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setReversingTransaction(row)}
              className="p-1 rounded text-red-600 hover:text-red-800 hover:bg-red-50 transition-colors"
              title="Reverse transaction"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      }
    }
  ];

  const totalCount = pagination?.totalCount || pagination?.total || transactions.length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title={isProjectManager ? 'Project Expenses' : 'General Ledger'}
        subtitle={
          totalCount
            ? `${totalCount} ledger transaction${totalCount === 1 ? '' : 's'} recorded`
            : isProjectManager
              ? 'Expenses recorded against this community service project'
              : 'Auditable record of all club income, expenses, and reversals'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('accounts:read') && !isProjectManager && (
              <Link to="/admin/accounts/summary">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<BarChart3 className="w-4 h-4" />}
                >
                  Financial Summary
                </Button>
              </Link>
            )}
            {hasPermission('accounts:manage') ? (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setIsCreateModalOpen(true)}
              >
                Record Transaction
              </Button>
            ) : isProjectManager ? (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setIsCreateModalOpen(true)}
              >
                Add Project Expense
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
        {/* Top Row: Search & Date Range */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="flex-1 min-w-[220px]">
            <Input
              name="search"
              placeholder="Search description, payee, receipt..."
              value={searchInput}
              onChange={handleSearchChange}
              prefix={<Search className="w-4 h-4 text-slate-400" />}
              aria-label="Search transactions"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">From</span>
              <div className="w-36">
                <Input
                  type="date"
                  name="fromDate"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  aria-label="From date"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">To</span>
              <div className="w-36">
                <Input
                  type="date"
                  name="toDate"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  aria-label="To date"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Attribute Filters & Reset */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          {!isProjectManager && (
            <div className="w-full sm:w-40">
              <Select
                name="typeFilter"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by type"
              >
                <option value="">All Types</option>
                <option value="Income">Income</option>
                <option value="Expense">Expense</option>
              </Select>
            </div>
          )}

          <div className="w-full sm:w-44">
            <Select
              name="categoryFilter"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="">All Categories</option>
              {ALL_CATEGORIES_WITH_SUBSCRIPTION.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-40">
            <Select
              name="reversalFilter"
              value={reversalFilter}
              onChange={(e) => {
                setReversalFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by entry status"
            >
              <option value="">All Entries</option>
              <option value="false">Normal Only</option>
              <option value="true">Reversals Only</option>
            </Select>
          </div>

          <div className="w-full sm:w-48">
            <Select
              name="paymentModeFilter"
              value={paymentModeFilter}
              onChange={(e) => {
                setPaymentModeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment mode"
            >
              <option value="">All Payment Modes</option>
              {PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </Select>
          </div>

          {(typeFilter || categoryFilter || paymentModeFilter || reversalFilter || fromDate || toDate || searchQuery) && (
            <div className="ml-auto flex items-center gap-2 text-xs">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="text-[#0F766E] hover:text-[#134E4A] underline font-medium"
              >
                Reset all filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Transactions Data Table */}
      <DataTable
        columns={columns}
        data={transactions}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        emptyMessage="No ledger entries found"
        emptySubtext="Auditable records of club income and expenses will appear here once recorded."
        isFiltered={Boolean(typeFilter || categoryFilter || paymentModeFilter || reversalFilter || fromDate || toDate || searchQuery)}
        noResultsMessage="No matching transactions found"
        noResultsSubtext="No ledger entries match your active search and filter criteria. Try resetting your filters."
        onClearFilters={clearFilters}
        emptyAction={
          hasPermission('accounts:manage') ? (
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              Record First Transaction
            </Button>
          ) : isProjectManager ? (
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              Add First Project Expense
            </Button>
          ) : null
        }
      />

      {/* Server Pagination */}
      {pagination?.totalPages > 1 && (
        <Pagination
          currentPage={pagination.page || page}
          totalPages={pagination.totalPages}
          totalRecords={pagination.totalCount}
          onPageChange={(newPage) => setPage(newPage)}
        />
      )}

      {/* Modals */}
      <TransactionFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        defaultProjectId={relatedProjectIdParam}
        onSuccess={handleTransactionMutationSuccess}
      />

      <TransactionEditModal
        isOpen={!!editingTransaction}
        onClose={() => setEditingTransaction(null)}
        transaction={editingTransaction}
        onSuccess={handleTransactionMutationSuccess}
      />

      <ReverseConfirmModal
        isOpen={!!reversingTransaction}
        onClose={() => setReversingTransaction(null)}
        transaction={reversingTransaction}
        onSuccess={handleTransactionMutationSuccess}
      />
    </div>
  );
};

export default LedgerListPage;
