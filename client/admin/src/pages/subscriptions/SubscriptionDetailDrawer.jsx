import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, CreditCard, Receipt, RotateCcw, AlertTriangle, Printer, Clock } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import RecordPaymentModal from './RecordPaymentModal.jsx';
import ReversePaymentModal from './ReversePaymentModal.jsx';
import ReceiptViewModal from './ReceiptViewModal.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export const SubscriptionDetailDrawer = ({
  isOpen,
  onClose,
  subscriptionId
}) => {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();

  const canRecordPayment = hasPermission('payments:create');
  const canReversePayment = hasPermission('payments:reverse');
  const canReadPayment = hasPermission('payments:read');

  // Sub-modal states
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [paymentToReverse, setPaymentToReverse] = useState(null);
  const [receiptPaymentId, setReceiptPaymentId] = useState(null);

  // Fetch full subscription details
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['subscription-detail', subscriptionId],
    queryFn: async () => {
      const res = await api.get(`/subscriptions/${subscriptionId}`);
      return res.data?.data;
    },
    enabled: isOpen && Boolean(subscriptionId)
  });

  const subscription = data;

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 overflow-hidden" role="dialog" aria-modal="true">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        <div className="fixed inset-y-0 right-0 max-w-full flex pl-4 sm:pl-10">
          <div className="w-screen max-w-3xl bg-white border-l border-slate-200 flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    Subscription & Payment Details
                  </h2>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {subscription?.title ? `${subscription.title}${subscription.fiscalYear ? ` (${subscription.fiscalYear})` : ''}` : 'Loading commitment details...'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors shrink-0"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto bg-[#F9FAFB] p-6 space-y-6">
              {isLoading ? (
                <LoadingScreen message="Loading subscription record..." />
              ) : isError ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  {error?.message || 'Failed to load subscription details'}
                </div>
              ) : subscription ? (
                <>
                  {/* Financial Overview Card */}
                  <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Member
                        </span>
                        <h3 className="text-base font-semibold text-slate-900 mt-0.5 truncate">
                          {subscription.member?.firstName} {subscription.member?.lastName}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {subscription.member?.phone} {subscription.member?.email ? `• ${subscription.member?.email}` : ''}
                        </p>
                      </div>
                      <div className="text-right flex flex-col items-end shrink-0">
                        <StatusBadge status={subscription.status} />
                        {subscription.isOverdue && (
                          <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-red-600">
                            <Clock className="w-3.5 h-3.5" /> Overdue
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100">
                      <div className="p-3 bg-[#F9FAFB] border border-slate-200 rounded-lg">
                        <span className="text-[11px] font-medium text-slate-500 block">Payable</span>
                        <span className="font-semibold text-slate-900 text-sm tabular-nums mt-0.5 block">
                          {formatCurrency(subscription.amountPayable)}
                        </span>
                      </div>
                      <div className="p-3 bg-[#F9FAFB] border border-slate-200 rounded-lg">
                        <span className="text-[11px] font-medium text-slate-500 block">Total Paid</span>
                        <span className="font-semibold text-emerald-700 text-sm tabular-nums mt-0.5 block">
                          {formatCurrency(subscription.amountPaid)}
                        </span>
                      </div>
                      <div className="p-3 bg-[#F9FAFB] border border-slate-200 rounded-lg">
                        <span className="text-[11px] font-medium text-slate-500 block">Remaining Balance</span>
                        <span className={`font-semibold text-sm tabular-nums mt-0.5 block ${subscription.balance > 0 && subscription.isOverdue ? 'text-red-600' : 'text-slate-900'}`}>
                          {formatCurrency(subscription.balance)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Top Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200">
                    <div className="text-xs text-slate-600">
                      {subscription.dueDate ? (
                        <span>Due Date: <strong className="font-semibold text-slate-900">{formatDate(subscription.dueDate)}</strong></span>
                      ) : (
                        <span>No specific due date assigned</span>
                      )}
                    </div>
                    {canRecordPayment && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Receipt}
                        disabled={subscription.balance <= 0 || subscription.member?.status === 'Deactivated'}
                        onClick={() => setIsRecordModalOpen(true)}
                      >
                        Record Payment
                      </Button>
                    )}
                  </div>

                  {/* Payment History Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Payment & Receipt History
                      </h4>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {subscription.payments?.length || 0} transaction{subscription.payments?.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {(!subscription.payments || subscription.payments.length === 0) ? (
                      <div className="p-8 text-center bg-white rounded-xl border border-dashed border-slate-200">
                        <Receipt className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-slate-800">No payments recorded yet</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Payments recorded against this subscription will generate sequential receipts here.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-[#F9FAFB] border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                <th className="py-2.5 px-3 text-left whitespace-nowrap">Receipt #</th>
                                <th className="py-2.5 px-3 text-left whitespace-nowrap">Date</th>
                                <th className="py-2.5 px-3 text-right whitespace-nowrap">Amount</th>
                                <th className="py-2.5 px-3 text-left whitespace-nowrap">Mode</th>
                                <th className="py-2.5 px-3 text-left whitespace-nowrap">Reference</th>
                                <th className="py-2.5 px-3 text-center whitespace-nowrap">Status</th>
                                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {subscription.payments.map((p) => (
                                <tr key={p._id} className="hover:bg-slate-50/70 transition-colors">
                                  <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                                    {p.receiptNumber}
                                  </td>
                                  <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                    {formatDate(p.paymentDate)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                    {formatCurrency(p.amount)}
                                  </td>
                                  <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                                    {p.paymentMode}
                                  </td>
                                  <td className="py-3 px-3 text-slate-500 text-[11px] max-w-[120px] truncate" title={p.referenceNumber || ''}>
                                    {p.referenceNumber || '-'}
                                  </td>
                                  <td className="py-3 px-3 text-center whitespace-nowrap">
                                    {p.reversed ? (
                                      <div className="inline-flex flex-col items-center" title={p.reversal?.reversalVoucherNumber ? `Reversal Voucher: ${p.reversal.reversalVoucherNumber}` : 'Reversed Payment'}>
                                        <StatusBadge status="Reversed" />
                                        {p.reversal?.reversalVoucherNumber && (
                                          <span className="text-[10px] text-red-600 font-mono mt-0.5">
                                            {p.reversal.reversalVoucherNumber}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <StatusBadge status="Active" />
                                    )}
                                  </td>
                                  <td className="py-3 px-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-2">
                                      {canReadPayment && (
                                        <button
                                          type="button"
                                          title="Print Receipt"
                                          onClick={() => setReceiptPaymentId(p._id)}
                                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 underline hover:text-slate-700 whitespace-nowrap"
                                        >
                                          <Printer className="w-3.5 h-3.5" />
                                          <span>Receipt</span>
                                        </button>
                                      )}
                                      {!p.reversed && canReversePayment && (
                                        <button
                                          type="button"
                                          title="Reverse Payment"
                                          onClick={() => setPaymentToReverse(p)}
                                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 whitespace-nowrap"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                          <span>Reverse</span>
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isRecordModalOpen && subscription && (
        <RecordPaymentModal
          isOpen={isRecordModalOpen}
          onClose={() => setIsRecordModalOpen(false)}
          subscription={subscription}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries(['subscriptions']);
          }}
          onPrintReceipt={(id) => {
            setReceiptPaymentId(id);
          }}
        />
      )}

      {/* Reverse Payment Modal */}
      {paymentToReverse && (
        <ReversePaymentModal
          isOpen={Boolean(paymentToReverse)}
          onClose={() => setPaymentToReverse(null)}
          payment={paymentToReverse}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries(['subscriptions']);
            queryClient.invalidateQueries(['payments']);
          }}
        />
      )}

      {/* Printable Receipt Modal */}
      {receiptPaymentId && (
        <ReceiptViewModal
          isOpen={Boolean(receiptPaymentId)}
          onClose={() => setReceiptPaymentId(null)}
          paymentId={receiptPaymentId}
        />
      )}
    </>
  );
};

export default SubscriptionDetailDrawer;
