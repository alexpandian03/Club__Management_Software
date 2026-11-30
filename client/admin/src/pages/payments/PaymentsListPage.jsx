import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer, RotateCcw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Button from '../../components/common/Button.jsx';
import Select from '../../components/common/Select.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ReceiptViewModal from '../subscriptions/ReceiptViewModal.jsx';
import ReversePaymentModal from '../subscriptions/ReversePaymentModal.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const PAYMENT_MODES = [
  { value: '', label: 'All Payment Modes' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Cheque', label: 'Cheque' },
  { value: 'Other', label: 'Other' }
];

const PAYMENT_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'reversed', label: 'Reversed' }
];

export const PaymentsListPage = () => {
  const { hasPermission } = useAuth();
  const canReversePayment = hasPermission('payments:reverse');
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [paymentToReverse, setPaymentToReverse] = useState(null);

  // Query payments
  const { data, isLoading } = useQuery({
    queryKey: ['all-payments', { page, limit, paymentModeFilter }],
    queryFn: async () => {
      const params = { page, limit };
      if (paymentModeFilter) params.paymentMode = paymentModeFilter;

      const res = await api.get('/payments', { params });
      return res.data;
    }
  });

  const payments = data?.data || [];
  const meta = data?.meta || { total: 0, page: 1, limit: 25, totalPages: 1 };

  const filteredPayments = payments.filter((p) => {
    if (statusFilter === 'active') return !p.reversed;
    if (statusFilter === 'reversed') return p.reversed;
    return true;
  });

  const columns = [
    {
      header: 'Receipt #',
      accessor: 'receiptNumber',
      cellClassName: 'font-semibold text-slate-900 font-mono'
    },
    {
      header: 'Payment Date',
      accessor: (row) => formatDate(row.paymentDate)
    },
    {
      header: 'Member',
      accessor: (row) => {
        if (row.memberId) {
          return `${row.memberId.firstName || ''} ${row.memberId.lastName || ''}`.trim() || 'Unknown';
        }
        return '-';
      },
      cellClassName: 'font-medium text-slate-900'
    },
    {
      header: 'Plan / Subscription',
      accessor: (row) => row.subscriptionId?.title || '-'
    },
    {
      header: 'Amount Paid',
      accessor: (row) => formatCurrency(row.amount),
      align: 'right'
    },
    {
      header: 'Mode',
      accessor: 'paymentMode'
    },
    {
      header: 'Reference',
      accessor: (row) => row.referenceNumber || '-',
      cellClassName: 'font-mono text-[11px] text-slate-500'
    },
    {
      header: 'Status',
      accessor: (row) => (
        row.reversed ? (
          <div
            className="inline-flex flex-col items-center"
            title={row.reversal?.reversalVoucherNumber ? `Reversal Voucher: ${row.reversal.reversalVoucherNumber}` : 'Reversed Payment'}
          >
            <StatusBadge status="Reversed" />
            {row.reversal?.reversalVoucherNumber && (
              <span className="text-[10px] text-red-600 font-mono mt-0.5" title={`Reversal Voucher: ${row.reversal.reversalVoucherNumber}`}>
                {row.reversal.reversalVoucherNumber}
              </span>
            )}
          </div>
        ) : (
          <StatusBadge status="Active" />
        )
      )
    },
    {
      header: 'Actions',
      align: 'center',
      render: (_, row) => (
        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="sm"
            icon={Printer}
            onClick={() => setSelectedPaymentId(row._id)}
            title="Print Official Receipt"
            className="text-slate-600 hover:text-slate-900"
          >
            View
          </Button>
          {!row.reversed && canReversePayment && (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={() => setPaymentToReverse(row)}
              title="Reverse Payment"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              Reverse
            </Button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Payments & Receipts"
        subtitle={meta.total ? `${meta.total} payment receipt${meta.total === 1 ? '' : 's'} recorded` : 'Comprehensive log of all member subscription dues payments and official issued receipts.'}
      />

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <div className="w-56">
          <Select
            value={paymentModeFilter}
            onChange={(e) => {
              setPaymentModeFilter(e.target.value);
              setPage(1);
            }}
            options={PAYMENT_MODES}
            aria-label="Filter by payment mode"
          />
        </div>
        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={PAYMENT_STATUSES}
            aria-label="Filter by status"
          />
        </div>
        {(paymentModeFilter || statusFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPaymentModeFilter('');
              setStatusFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Payments Table */}
      <DataTable
        columns={columns}
        data={filteredPayments}
        isLoading={isLoading}
        onRowClick={(row) => setSelectedPaymentId(row._id)}
        emptyMessage="No payments yet"
        emptySubtext="Payment transactions recorded against member subscriptions will appear here."
        isFiltered={Boolean(paymentModeFilter || statusFilter)}
        noResultsMessage="No matching payments found"
        noResultsSubtext="No payment records match your active filters. Try resetting the filters."
        onClearFilters={() => {
          setPaymentModeFilter('');
          setStatusFilter('');
          setPage(1);
        }}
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

      {/* Printable Receipt Modal */}
      {selectedPaymentId && (
        <ReceiptViewModal
          isOpen={Boolean(selectedPaymentId)}
          onClose={() => setSelectedPaymentId(null)}
          paymentId={selectedPaymentId}
        />
      )}

      {/* Reverse Payment Modal */}
      {paymentToReverse && (
        <ReversePaymentModal
          isOpen={Boolean(paymentToReverse)}
          onClose={() => setPaymentToReverse(null)}
          payment={paymentToReverse}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['all-payments'] });
          }}
        />
      )}
    </div>
  );
};

export default PaymentsListPage;
