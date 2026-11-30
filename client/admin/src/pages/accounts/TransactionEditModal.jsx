import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Upload, X, AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import FormField from '../../components/common/FormField.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import {
  MANUAL_INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_MODES
} from '../../constants/transactionCategories.js';

export const TransactionEditModal = ({
  isOpen,
  onClose,
  transaction,
  onSuccess
}) => {
  const toast = useToast();

  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [payerPayee, setPayerPayee] = useState('');
  const [relatedProjectId, setRelatedProjectId] = useState('');
  const [relatedMeetingId, setRelatedMeetingId] = useState('');
  const [relatedMemberId, setRelatedMemberId] = useState('');
  const [receiptDocumentUrl, setReceiptDocumentUrl] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (transaction) {
      setCategory(transaction.category || '');
      setDescription(transaction.description || '');
      setPaymentMode(transaction.paymentMode || 'Cash');
      setPayerPayee(transaction.payerPayee || '');
      setRelatedProjectId(
        typeof transaction.relatedProjectId === 'object'
          ? transaction.relatedProjectId?._id
          : transaction.relatedProjectId || ''
      );
      setRelatedMeetingId(
        typeof transaction.relatedMeetingId === 'object'
          ? transaction.relatedMeetingId?._id
          : transaction.relatedMeetingId || ''
      );
      setRelatedMemberId(
        typeof transaction.relatedMemberId === 'object'
          ? transaction.relatedMemberId?._id
          : transaction.relatedMemberId || ''
      );
      setReceiptDocumentUrl(transaction.receiptDocumentUrl || '');
    }
    setErrors({});
    setApiError('');
  }, [transaction, isOpen]);

  // Fetch dropdowns
  const { data: projectsData } = useQuery({
    queryKey: ['projects-select'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  const { data: meetingsData } = useQuery({
    queryKey: ['meetings-select'],
    queryFn: async () => {
      const res = await api.get('/meetings', { params: { limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  const { data: membersData } = useQuery({
    queryKey: ['active-members-select'],
    queryFn: async () => {
      const res = await api.get('/members', { params: { status: 'Active', limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  const projectOptions = (projectsData || []).map((p) => ({
    value: p._id,
    label: `${p.title} (${p.status || 'Active'})`
  }));

  const meetingOptions = (meetingsData || []).map((m) => ({
    value: m._id,
    label: `${m.title} (${m.meetingType || 'Regular'})`
  }));

  const memberOptions = (membersData || []).map((m) => ({
    value: m._id,
    label: `${m.firstName || ''} ${m.lastName || ''} (${m.clubRole || 'Member'})`.trim()
  }));

  // Handle Receipt Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setErrors((prev) => ({ ...prev, receipt: 'Only images or PDF documents are permitted.' }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, receipt: 'Document size cannot exceed 5 MB.' }));
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    setErrors((prev) => ({ ...prev, receipt: undefined }));

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'receipts');

      const res = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percent);
          }
        }
      });

      const uploadedUrl = res.data?.data?.url || res.data?.url;
      if (uploadedUrl) {
        setReceiptDocumentUrl(uploadedUrl);
      }
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        receipt: err.message || 'Failed to upload document.'
      }));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const validate = () => {
    const errs = {};
    if (!description.trim()) {
      errs.description = 'Description is required';
    } else if (description.trim().length > 250) {
      errs.description = 'Description cannot exceed 250 characters';
    }

    if (category === 'Subscription') {
      errs.category = 'Subscription category cannot be selected manually';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    const payload = {
      description: description.trim(),
      category,
      paymentMode,
      payerPayee: payerPayee.trim() || undefined,
      receiptDocumentUrl: receiptDocumentUrl || undefined,
      relatedProjectId: relatedProjectId || null,
      relatedMeetingId: relatedMeetingId || null,
      relatedMemberId: relatedMemberId || null
    };

    setIsSubmitting(true);
    try {
      await api.put(`/accounts/transactions/${transaction._id}`, payload);
      toast?.showSuccess?.('Ledger transaction updated successfully.');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.code === 'TRANSACTION_TYPE_AND_AMOUNT_IMMUTABLE') {
        setApiError('Transaction amount and type are immutable and cannot be modified.');
      } else if (err.code === 'IMMUTABLE_RECORD') {
        setApiError('Auto-generated and reversal records cannot be modified.');
      } else if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
      } else {
        setApiError(err.message || 'Failed to update transaction.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!transaction) return null;

  const categoryChoices =
    transaction.type === 'Income' ? MANUAL_INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Ledger Transaction"
      size="xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
        )}

        {/* 1. Read-Only Accounting Invariants */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-100/80 border border-slate-200 rounded-lg">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase block flex items-center gap-1">
              <Lock className="w-3 h-3 text-slate-400" /> Type (Immutable)
            </span>
            <span className={`text-xs font-bold ${transaction.type === 'Income' ? 'text-emerald-700' : 'text-rose-700'}`}>
              {transaction.type}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase block flex items-center gap-1">
              <Lock className="w-3 h-3 text-slate-400" /> Amount (Immutable)
            </span>
            <span className="text-sm font-bold font-mono text-slate-900">
              {formatCurrency(transaction.amount || 0)}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase block">
              Transaction Date
            </span>
            <span className="text-xs font-medium text-slate-800">
              {formatDate(transaction.transactionDate)}
            </span>
          </div>
        </div>

        {/* 2. Category & Payment Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category" required error={errors.category} id="edit-category">
            <Select
              id="edit-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={categoryChoices.map((c) => ({ value: c, label: c }))}
              required
            />
          </FormField>

          <FormField label="Payment Mode" required error={errors.paymentMode} id="edit-payment-mode">
            <Select
              id="edit-payment-mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))}
              required
            />
          </FormField>
        </div>

        {/* 3. Description & Payer/Payee */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Description / Narration" required error={errors.description} id="edit-desc">
            <Input
              id="edit-desc"
              type="text"
              placeholder="Narration..."
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </FormField>

          <FormField
            label={transaction.type === 'Income' ? 'Payer Name' : 'Payee / Vendor Name'}
            error={errors.payerPayee}
            id="edit-payer-payee"
          >
            <Input
              id="edit-payer-payee"
              type="text"
              placeholder="Name..."
              maxLength={120}
              value={payerPayee}
              onChange={(e) => setPayerPayee(e.target.value)}
            />
          </FormField>
        </div>

        {/* 4. Entity Links */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
            Associated Entity Links
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Project" error={errors.relatedProjectId} id="edit-project">
              <Select
                id="edit-project"
                value={relatedProjectId}
                onChange={(e) => setRelatedProjectId(e.target.value)}
                options={[{ value: '', label: 'None' }, ...projectOptions]}
              />
            </FormField>

            <FormField label="Meeting" error={errors.relatedMeetingId} id="edit-meeting">
              <Select
                id="edit-meeting"
                value={relatedMeetingId}
                onChange={(e) => setRelatedMeetingId(e.target.value)}
                options={[{ value: '', label: 'None' }, ...meetingOptions]}
              />
            </FormField>

            <FormField label="Member" error={errors.relatedMemberId} id="edit-member">
              <Select
                id="edit-member"
                value={relatedMemberId}
                onChange={(e) => setRelatedMemberId(e.target.value)}
                options={[{ value: '', label: 'None' }, ...memberOptions]}
              />
            </FormField>
          </div>
        </div>

        {/* 5. Supporting Document */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 select-none">
            Supporting Document / Receipt
          </label>
          {receiptDocumentUrl ? (
            <div className="flex items-center justify-between p-2.5 border border-emerald-200 bg-emerald-50 rounded-md text-xs">
              <div className="flex items-center gap-2 truncate">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <a
                  href={receiptDocumentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-800 hover:underline truncate"
                >
                  Document attached (view)
                </a>
              </div>
              <button
                type="button"
                onClick={() => setReceiptDocumentUrl('')}
                className="text-slate-400 hover:text-red-600 p-1 rounded"
                title="Remove attachment"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md text-xs font-medium bg-white text-slate-700 hover:bg-slate-50 shadow-xs">
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>{isUploading ? `Uploading ${uploadProgress}%...` : 'Upload Receipt'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFileUpload}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
              {isUploading && (
                <div className="w-24 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-slate-900 h-full transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting || isUploading}>
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default TransactionEditModal;
