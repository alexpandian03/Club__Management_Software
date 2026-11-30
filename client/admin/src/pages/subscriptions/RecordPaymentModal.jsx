import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import FormField from '../../components/common/FormField.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ImageUpload from '../../components/common/ImageUpload.jsx';
import { formatCurrency, parseRupeesToPaise } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { CheckCircle2, Printer, AlertTriangle } from 'lucide-react';

const PAYMENT_MODES = ['UPI', 'Cash', 'Cheque', 'Bank Transfer', 'Other'];

export const RecordPaymentModal = ({
  isOpen,
  onClose,
  subscription,
  onSuccess,
  onPrintReceipt
}) => {
  const { showToast } = useToast();

  // Canonical today in Asia/Kolkata YYYY-MM-DD
  const todayKolkata = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  const [amountRupees, setAmountRupees] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayKolkata);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Success state with receipt info
  const [successResult, setSuccessResult] = useState(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setAmountRupees('');
      setPaymentDate(todayKolkata);
      setPaymentMode('UPI');
      setReferenceNumber('');
      setNotes('');
      setProofImageUrl('');
      setErrors({});
      setServerError('');
      setSuccessResult(null);
      setIsSubmitting(false);
    }
  }, [isOpen, todayKolkata]);

  const currentBalancePaise = subscription?.balance ?? 0;
  const currentPayablePaise = subscription?.amountPayable ?? 0;
  const currentPaidPaise = subscription?.amountPaid ?? 0;

  // Derive parsed amount and live balance preview
  let parsedPaise = 0;
  let parseError = '';
  if (amountRupees.trim()) {
    try {
      parsedPaise = parseRupeesToPaise(amountRupees);
      if (parsedPaise <= 0) {
        parseError = 'Amount must be greater than zero';
      } else if (parsedPaise > currentBalancePaise) {
        parseError = `Amount exceeds remaining balance (${formatCurrency(currentBalancePaise)})`;
      }
    } catch (err) {
      parseError = err.message || 'Invalid amount format';
    }
  }

  const liveRemainingPaise = Math.max(0, currentBalancePaise - (parseError ? 0 : parsedPaise));

  // Determine predicted resulting status
  const predictedStatus =
    liveRemainingPaise === 0
      ? 'Active'
      : currentPaidPaise + parsedPaise > 0
      ? 'Partial'
      : 'Pending';

  const validate = () => {
    const errs = {};
    if (!amountRupees.trim()) {
      errs.amountRupees = 'Payment amount is required';
    } else if (parseError) {
      errs.amountRupees = parseError;
    }

    if (!paymentDate) {
      errs.paymentDate = 'Payment date is required';
    } else if (paymentDate > todayKolkata) {
      errs.paymentDate = 'Payment date cannot be in the future';
    }

    if (!paymentMode) {
      errs.paymentMode = 'Payment mode is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setServerError('');

    try {
      const payload = {
        amount: parsedPaise,
        paymentDate,
        paymentMode,
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim(),
        ...(proofImageUrl ? { proofImageUrl } : {})
      };

      const res = await api.post(`/subscriptions/${subscription._id}/payments`, payload);
      const paymentData = res.data?.data;

      setSuccessResult(paymentData);
      showToast(`Payment recorded! Receipt: ${paymentData?.receiptNumber}`, 'success');
      onSuccess?.(paymentData);
    } catch (err) {
      if (err.code === 'OVERPAYMENT') {
        setServerError('Payment amount exceeds current balance. The balance has been updated.');
        onSuccess?.(); // Trigger parent refresh of subscription balance
      } else if (err.code === 'MEMBER_DEACTIVATED') {
        setServerError('Cannot record payment: the member is currently deactivated.');
      } else if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
        setServerError(err.message || 'Validation error');
      } else {
        setServerError(err.message || 'Failed to record payment');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const memberName = subscription?.member
    ? `${subscription.member.firstName} ${subscription.member.lastName}`
    : subscription?.memberName || 'Member';
  const planTitle = subscription?.title || 'Subscription Plan';
  const modalSubtitle = `${memberName} · ${planTitle}`;

  // Success state modal
  if (successResult) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Payment Recorded Successfully"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {onPrintReceipt && (
              <Button
                variant="primary"
                icon={Printer}
                onClick={() => {
                  const paymentId = successResult.payment?._id || successResult._id;
                  onPrintReceipt(paymentId);
                  onClose();
                }}
              >
                Print Receipt
              </Button>
            )}
          </div>
        }
      >
        <div className="py-4 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div>
            <h4 className="text-base font-semibold text-slate-900">
              Receipt: {successResult.receiptNumber}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              Payment of <span className="font-semibold text-slate-900">{formatCurrency(successResult.amount)}</span> has been securely posted to the accounts ledger.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-left max-w-sm mx-auto space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Subscription Status:</span>
              <StatusBadge status={successResult.subscriptionStatus} />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Remaining Balance:</span>
              <span className="font-semibold text-slate-900 font-mono">
                {formatCurrency(successResult.balance ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record payment"
      subtitle={modalSubtitle}
      size="md"
      footer={
        <div className="flex items-center justify-between w-full">
          {/* Left: live status badge & remaining preview */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">
              After this payment: balance{' '}
              <span className="font-semibold font-mono text-slate-900">
                {formatCurrency(liveRemainingPaise)}
              </span>
            </span>
            <StatusBadge status={predictedStatus} />
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              isLoading={isSubmitting}
              disabled={isSubmitting || Boolean(parseError) || !amountRupees.trim()}
              aria-label="Submit Payment"
            >
              Record payment
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Top Summary Card: 3 columns (Payable, Paid, Balance) */}
        <div className="grid grid-cols-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-center divide-x divide-slate-200">
          <div className="px-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Payable
            </span>
            <span className="text-sm font-semibold font-mono text-slate-900 mt-0.5 block">
              {formatCurrency(currentPayablePaise)}
            </span>
          </div>
          <div className="px-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Paid
            </span>
            <span className="text-sm font-semibold font-mono text-slate-900 mt-0.5 block">
              {formatCurrency(currentPaidPaise)}
            </span>
          </div>
          <div className="px-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Balance
            </span>
            <span className="text-sm font-semibold font-mono text-slate-900 mt-0.5 block">
              {formatCurrency(currentBalancePaise)}
            </span>
          </div>
        </div>

        {/* Amount Field */}
        <FormField
          label="Payment Amount"
          required
          error={errors.amountRupees || parseError}
          helperText={`Cannot be more than the balance of ${formatCurrency(currentBalancePaise)}`}
        >
          <Input
            prefix="₹"
            placeholder="e.g. 5000 or 5000.50"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            error={errors.amountRupees || parseError}
          />
        </FormField>

        {/* Payment Mode Pills */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5 select-none">
            Payment Mode <span className="text-red-500 ml-0.5">*</span>
          </label>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Payment Mode">
            {PAYMENT_MODES.map((mode) => {
              const isSelected = paymentMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setPaymentMode(mode)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-none'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
          {errors.paymentMode && (
            <p className="text-[11px] text-red-600 font-medium mt-1">
              {errors.paymentMode}
            </p>
          )}
        </div>

        {/* Payment Date and Reference side by side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Payment Date" required error={errors.paymentDate}>
            <Input
              type="date"
              max={todayKolkata}
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              error={errors.paymentDate}
            />
          </FormField>

          <FormField label="Reference (optional)">
            <Input
              placeholder="Cheque #, UTR, UPI ref"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
            />
          </FormField>
        </div>

        {/* Notes (Optional) */}
        <FormField label="Notes (optional)">
          <textarea
            rows={2}
            className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-colors"
            placeholder="Optional remarks..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>

        {/* Payment Proof / Receipt Image (Optional) */}
        <ImageUpload
          folder="receipts"
          label="Payment Proof / Receipt Image (optional)"
          helperText="Upload UPI screenshot, cash receipt, cheque photo, or bank transfer slip (JPG, PNG, WebP up to 5 MB)."
          value={proofImageUrl}
          onChange={setProofImageUrl}
          disabled={isSubmitting}
          error={errors.proofImageUrl}
        />
      </form>
    </Modal>
  );
};

export default RecordPaymentModal;
