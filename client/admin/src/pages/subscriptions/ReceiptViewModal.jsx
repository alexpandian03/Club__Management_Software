import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import ReversePaymentModal from './ReversePaymentModal.jsx';
import { formatCurrency, formatDate, amountInWords } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Printer, AlertTriangle, Building2, RotateCcw, Mail } from 'lucide-react';

export const ReceiptViewModal = ({ isOpen, onClose, paymentId }) => {
  const { user, hasPermission } = useAuth();
  const { addToast } = useToast();
  const canReversePayment = hasPermission('payments:reverse');
  const canResendReceipt =
    hasPermission('payments:read') && ['Super Admin', 'Accounts Manager'].includes(user?.role);
  const queryClient = useQueryClient();
  const [isReverseModalOpen, setIsReverseModalOpen] = useState(false);
  const [isResendingEmail, setIsResendingEmail] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['printable-receipt', paymentId],
    queryFn: async () => {
      const res = await api.get(`/payments/${paymentId}/receipt`);
      return res.data?.data;
    },
    enabled: isOpen && Boolean(paymentId)
  });

  const receipt = data;

  const handlePrint = () => {
    if (!receipt || isLoading || isError) return;

    const originalTitle = document.title;
    const originalOverflow = document.body.style.overflow;

    if (receipt?.receiptNumber) {
      document.title = receipt.receiptNumber;
    }
    document.body.style.overflow = 'visible';

    const restore = () => {
      document.title = originalTitle;
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('afterprint', restore);
    };

    window.addEventListener('afterprint', restore);
    window.print();
    setTimeout(restore, 1000);
  };

  const handleResendEmail = async () => {
    const memberEmail = receipt?.member?.email || receipt?.memberEmail;
    if (!paymentId || !memberEmail) return;
    setIsResendingEmail(true);
    try {
      await api.post(`/payments/${paymentId}/resend-receipt`);
      addToast({
        type: 'success',
        title: 'Receipt Email Queued',
        message: 'Receipt email has been queued for delivery.'
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Resend Failed',
        message: err.message || 'Unable to resend receipt email.'
      });
    } finally {
      setIsResendingEmail(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Payment Receipt"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full print:hidden">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {canResendReceipt && receipt && (
              (receipt.member?.email || receipt.memberEmail) ? (
                <Button
                  variant="secondary"
                  icon={Mail}
                  onClick={handleResendEmail}
                  isLoading={isResendingEmail}
                  disabled={isLoading || isError || isResendingEmail}
                >
                  Resend receipt email
                </Button>
              ) : (
                <span className="text-xs text-slate-500 px-2" data-testid="no-email-on-file">
                  No email on file
                </span>
              )
            )}
            {!receipt?.reversed && canReversePayment && (
              <Button
                variant="danger"
                icon={RotateCcw}
                onClick={() => setIsReverseModalOpen(true)}
                disabled={isLoading || isError || !receipt}
              >
                Reverse Payment
              </Button>
            )}
            <Button
              variant="primary"
              icon={Printer}
              onClick={handlePrint}
              disabled={isLoading || isError || !receipt}
            >
              Print Receipt
            </Button>
          </div>
        }
      >
      {/* Scoped Print Stylesheet */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          html, body {
            overflow: visible !important;
            height: auto !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          aside, header, nav, footer, button, .no-print, [aria-hidden="true"], .backdrop-blur-xs {
            display: none !important;
          }
          body:has(#printable-receipt) *:not(:has(#printable-receipt)):not(#printable-receipt):not(#printable-receipt *) {
            display: none !important;
          }
          #root, #root > div, main, [role="dialog"], [role="dialog"] > div {
            position: static !important;
            inset: auto !important;
            transform: none !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: transparent !important;
            display: block !important;
          }
          [role="dialog"] .overflow-y-auto {
            overflow: visible !important;
            height: auto !important;
            max-height: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          #printable-receipt {
            box-sizing: border-box !important;
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 14px !important;
            background: #ffffff !important;
            border: 1px solid #0f172a !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printable-receipt * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            text-shadow: none !important;
          }
        }
      `}</style>

      {isLoading ? (
        <div className="p-8">
          <LoadingScreen message="Loading printable receipt details..." />
        </div>
      ) : isError ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error?.message || 'Failed to load receipt details'}
        </div>
      ) : receipt ? (
        <div
          id="printable-receipt"
          className="bg-white p-6 border border-slate-200 rounded-lg text-slate-800 space-y-5 print:border print:border-black print:p-4 print:space-y-4 print:text-black print:rounded-none"
        >
          {/* Reversed Banner if applicable */}
          {receipt.reversed && (
            <div className="border-2 border-red-600 bg-red-50 text-red-700 p-3 rounded-md flex items-center justify-between print:border-2 print:border-black print:bg-slate-100 print:text-black">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 print:text-black" />
                <div>
                  <span className="font-bold text-sm tracking-wide uppercase print:text-black">REVERSED RECEIPT</span>
                  <p className="text-xs text-red-600 mt-0.5 print:text-black">
                    Reversal Voucher: <strong>{receipt.reversalVoucherNumber}</strong>
                    {receipt.reversalDate ? ` on ${formatDate(receipt.reversalDate)}` : ''}
                  </p>
                  {receipt.reversalReason && (
                    <p className="text-xs text-red-600 mt-0.5 italic print:text-black">
                      Reason: {receipt.reversalReason}
                    </p>
                  )}
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 bg-red-600 text-white rounded print:border print:border-black print:bg-white print:text-black">
                CANCELLED
              </span>
            </div>
          )}

          {/* Club Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-200 pb-4 gap-4 print:border-b-2 print:border-black print:pb-3">
            <div className="flex items-center gap-3">
              {receipt.club?.logoUrl ? (
                <img
                  src={receipt.club.logoUrl}
                  alt={receipt.club.name}
                  className="w-14 h-14 object-contain rounded print:w-12 print:h-12"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-lg print:border print:border-black print:bg-transparent print:text-black">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div>
                <h2 className="text-base font-bold text-slate-900 uppercase tracking-wide print:text-black">
                  {receipt.club?.name || 'Club Management'}
                </h2>
                {receipt.club?.address && (
                  <p className="text-[11px] text-slate-500 max-w-sm mt-0.5 leading-tight print:text-black">
                    {receipt.club.address}
                  </p>
                )}
                <p className="text-[11px] text-slate-500 mt-0.5 print:text-black">
                  {receipt.club?.phone ? `Phone: ${receipt.club.phone}` : ''}
                  {receipt.club?.email ? ` | Email: ${receipt.club.email}` : ''}
                </p>
              </div>
            </div>

            <div className="sm:text-right print:text-right">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-900 bg-slate-100 px-2.5 py-1 rounded inline-block print:border print:border-black print:bg-transparent print:text-black">
                Official Receipt
              </span>
              <p className="text-xs font-bold font-mono text-slate-900 mt-1.5 print:text-black">
                {receipt.receiptNumber}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 print:text-black">
                Date: {formatDate(receipt.date)}
              </p>
            </div>
          </div>

          {/* Member Coordinates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50/70 p-3.5 rounded-lg border border-slate-100 print:bg-transparent print:border print:border-black print:p-3 print:grid-cols-2">
            <div>
              <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider print:text-black">
                Received With Thanks From:
              </span>
              <span className="block font-bold text-slate-900 text-sm mt-0.5 print:text-black">
                {receipt.member?.name || 'Valued Member'}
              </span>
              {receipt.member?.phone && (
                <span className="block text-slate-600 mt-0.5 print:text-black">Phone: {receipt.member.phone}</span>
              )}
              {receipt.member?.email && (
                <span className="block text-slate-600 print:text-black">Email: {receipt.member.email}</span>
              )}
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider print:text-black">
                Payment Particulars:
              </span>
              <span className="block text-slate-800 font-medium mt-0.5 print:text-black">
                Plan: <strong className="text-slate-900 print:text-black">{receipt.planTitle}</strong>
              </span>
              <span className="block text-slate-700 mt-0.5 print:text-black">
                Mode: <strong className="print:text-black">{receipt.paymentMode}</strong>
                {receipt.referenceNumber ? ` (Ref: ${receipt.referenceNumber})` : ''}
              </span>
            </div>
          </div>

          {/* Receipt Financial Table */}
          <table className="w-full text-xs border border-slate-200 rounded overflow-hidden print:border print:border-black">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 print:bg-slate-100 print:border-b print:border-black print:text-black">
                <th className="py-2 px-3 text-left font-semibold print:text-black">Description</th>
                <th className="py-2 px-3 text-right font-semibold print:text-black">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100 print:border-b print:border-black">
                <td className="py-2.5 px-3">
                  <span className="font-semibold text-slate-900 block print:text-black">
                    Subscription Dues ({receipt.planTitle})
                  </span>
                  {receipt.notes && (
                    <span className="text-[11px] text-slate-500 italic block mt-0.5 print:text-black">
                      Notes: {receipt.notes}
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900 print:text-black">
                  {formatCurrency(receipt.amount)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold border-t border-slate-200 print:bg-transparent print:border-t print:border-black">
                <td className="py-2 px-3 text-slate-700 print:text-black">Total Paid</td>
                <td className="py-2 px-3 text-right font-mono text-slate-900 text-sm print:text-black">
                  {formatCurrency(receipt.amount)}
                </td>
              </tr>
              <tr className="bg-white text-slate-600 text-[11px] print:text-black">
                <td className="py-1.5 px-3 print:text-black">Remaining Balance After This Payment</td>
                <td className="py-1.5 px-3 text-right font-mono text-slate-800 print:text-black font-semibold">
                  {formatCurrency(receipt.balance ?? 0)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Amount In Words */}
          <div className="bg-slate-50 p-3 rounded border border-slate-100 text-xs print:bg-transparent print:border print:border-black print:p-2.5">
            <span className="text-slate-500 font-medium block print:text-black">Amount In Words:</span>
            <span className="font-semibold text-slate-900 block mt-0.5 italic print:text-black">
              {amountInWords(receipt.amount)}
            </span>
          </div>

          {/* Signatures & Footer */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-xs border-t border-slate-200 mt-6 print:pt-6 print:border-t print:border-black print:mt-4">
            <div>
              <span className="block text-[11px] text-slate-500 print:text-black">Recorded By:</span>
              <span className="block font-medium text-slate-800 mt-0.5 print:text-black">
                {receipt.recordedBy?.name || 'Club Office'}
              </span>
            </div>

            <div className="text-right">
              <div className="border-b border-slate-300 w-44 ml-auto mb-1 print:border-b print:border-black"></div>
              <span className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider print:text-black">
                Authorized Signatory
              </span>
            </div>
          </div>

          {receipt.proofImageUrl && (
            <div className="mt-4 pt-4 border-t border-slate-200 print:hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Attached Payment Proof ({receipt.paymentMode})
                </span>
                <a
                  href={receipt.proofImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-900 underline"
                >
                  Open full image
                </a>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 flex justify-center">
                <img
                  src={receipt.proofImageUrl}
                  alt={`Payment proof for ${receipt.receiptNumber}`}
                  className="max-h-56 object-contain rounded"
                />
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Modal>

    {isReverseModalOpen && receipt && (
      <ReversePaymentModal
        isOpen={isReverseModalOpen}
        onClose={() => setIsReverseModalOpen(false)}
        payment={{
          _id: paymentId,
          receiptNumber: receipt.receiptNumber,
          amount: receipt.amount,
          paymentMode: receipt.paymentMode
        }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['printable-receipt', paymentId] });
          queryClient.invalidateQueries({ queryKey: ['all-payments'] });
          queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
          queryClient.invalidateQueries({ queryKey: ['subscription'] });
        }}
      />
    )}
  </>
  );
};

export default ReceiptViewModal;
