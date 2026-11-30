import React, { useState } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import FormField from '../../components/common/FormField.jsx';
import { formatCurrency } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { AlertTriangle } from 'lucide-react';

export const ReversePaymentModal = ({
  isOpen,
  onClose,
  payment,
  onSuccess
}) => {
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!payment) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed || trimmed.length < 5) {
      setError('Reversal reason must be at least 5 characters long');
      return;
    }
    if (trimmed.length > 300) {
      setError('Reversal reason cannot exceed 300 characters');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await api.post(`/payments/${payment._id}/reverse`, {
        reason: trimmed
      });
      const data = res.data?.data;
      showToast(
        `Payment reversed successfully! Voucher: ${data?.reversalVoucherNumber}`,
        'success'
      );
      onSuccess?.(data);
      onClose();
    } catch (err) {
      if (err.code === 'PAYMENT_ALREADY_REVERSED') {
        setError('This payment has already been reversed.');
      } else {
        setError(err.message || 'Failed to reverse payment');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reverse Member Payment"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitting || reason.trim().length < 5}
          >
            Confirm Reversal
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Warning Banner */}
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-red-900 text-xs">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-red-800">
              Warning: This financial reversal cannot be undone.
            </p>
            <p className="text-red-700 leading-relaxed">
              Reversing receipt <strong>{payment.receiptNumber}</strong> will generate an offsetting reversal voucher, restore <strong>{formatCurrency(payment.amount)}</strong> to the member's outstanding balance, and record a contra transaction in the accounts ledger.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">Receipt Number:</span>
            <span className="font-semibold text-slate-800">{payment.receiptNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Amount to Reverse:</span>
            <span className="font-semibold text-slate-800 font-mono">
              {formatCurrency(payment.amount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Mode:</span>
            <span className="text-slate-700">{payment.paymentMode}</span>
          </div>
        </div>

        <FormField
          label="Reversal Reason"
          required
          error={error}
          helperText={`${reason.trim().length}/300 characters (minimum 5 required)`}
        >
          <textarea
            rows={3}
            className="w-full text-xs rounded-md border border-slate-300 px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all"
            placeholder="e.g. Cheque bounced due to signature mismatch, or duplicate payment recorded in error..."
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
          />
        </FormField>
      </form>
    </Modal>
  );
};

export default ReversePaymentModal;
