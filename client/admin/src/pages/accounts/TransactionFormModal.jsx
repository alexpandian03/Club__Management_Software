import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Upload, X, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import FormField from '../../components/common/FormField.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatCurrency, parseRupeesToPaise } from '../../utils/formatters.js';
import {
  MANUAL_INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_MODES
} from '../../constants/transactionCategories.js';

export const TransactionFormModal = ({
  isOpen,
  onClose,
  onSuccess,
  defaultProjectId = ''
}) => {
  const { user, hasPermission } = useAuth();
  const toast = useToast();

  const isProjectManager =
    user?.roleName === 'Project Manager' ||
    (hasPermission('project_expense_create') && !hasPermission('accounts:manage'));

  const todayStr = new Date().toISOString().slice(0, 10);

  const [type, setType] = useState(isProjectManager ? 'Expense' : 'Income');
  const [category, setCategory] = useState(isProjectManager ? 'Project' : 'Donation');
  const [amountRupees, setAmountRupees] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayStr);
  const [paymentMode, setPaymentMode] = useState('Bank Transfer');
  const [description, setDescription] = useState('');
  const [payerPayee, setPayerPayee] = useState('');
  const [relatedProjectId, setRelatedProjectId] = useState(defaultProjectId);
  const [relatedMeetingId, setRelatedMeetingId] = useState('');
  const [relatedMemberId, setRelatedMemberId] = useState('');
  const [receiptDocumentUrl, setReceiptDocumentUrl] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When type changes, adjust default category
  useEffect(() => {
    if (isProjectManager) {
      setType('Expense');
      setCategory('Project');
    } else if (type === 'Income') {
      if (!MANUAL_INCOME_CATEGORIES.includes(category)) {
        setCategory(MANUAL_INCOME_CATEGORIES[0]);
      }
    } else {
      if (!EXPENSE_CATEGORIES.includes(category)) {
        setCategory(EXPENSE_CATEGORIES[0]);
      }
    }
  }, [type, isProjectManager]);

  // If defaultProjectId is provided or changes
  useEffect(() => {
    if (defaultProjectId) {
      setRelatedProjectId(defaultProjectId);
    }
  }, [defaultProjectId]);

  // Fetch projects for dropdown
  const { data: projectsData } = useQuery({
    queryKey: ['projects-select'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  // Fetch meetings for dropdown (only if not Project Manager)
  const { data: meetingsData } = useQuery({
    queryKey: ['meetings-select'],
    queryFn: async () => {
      const res = await api.get('/meetings', { params: { limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen && !isProjectManager
  });

  // Fetch active members for dropdown (only if not Project Manager)
  const { data: membersData } = useQuery({
    queryKey: ['active-members-select'],
    queryFn: async () => {
      const res = await api.get('/members', { params: { status: 'Active', limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isOpen && !isProjectManager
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

  // Parse amount in real-time for live preview
  let parsedAmountPaise = null;
  let amountParseError = null;
  if (amountRupees.trim()) {
    try {
      const p = parseRupeesToPaise(amountRupees);
      if (p <= 0) {
        amountParseError = 'Amount must be greater than zero.';
      } else {
        parsedAmountPaise = p;
      }
    } catch (err) {
      amountParseError = err.message;
    }
  }

  // Handle Receipt Document Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setErrors((prev) => ({ ...prev, receipt: 'Only images (JPG, PNG) or PDF documents are permitted.' }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, receipt: 'Supporting document size cannot exceed 5 MB.' }));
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
        receipt: err.message || 'Failed to upload supporting document.'
      }));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const validate = () => {
    const errs = {};

    if (!amountRupees.trim()) {
      errs.amount = 'Transaction amount is required';
    } else if (amountParseError) {
      errs.amount = amountParseError;
    }

    if (!transactionDate) {
      errs.transactionDate = 'Transaction date is required';
    } else if (transactionDate > todayStr) {
      errs.transactionDate = 'Transaction date cannot be in the future (Asia/Kolkata)';
    }

    if (!description.trim()) {
      errs.description = 'Description is required';
    } else if (description.trim().length > 250) {
      errs.description = 'Description cannot exceed 250 characters';
    }

    if (isProjectManager && !relatedProjectId) {
      errs.relatedProjectId = 'Project selection is mandatory for Project Managers';
    }

    if (category === 'Subscription') {
      errs.category = 'Subscription category is strictly reserved for auto-generated payment records';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    const payload = {
      type,
      category,
      amount: parsedAmountPaise,
      transactionDate,
      paymentMode,
      description: description.trim(),
      payerPayee: payerPayee.trim() || undefined,
      receiptDocumentUrl: receiptDocumentUrl || undefined
    };

    if (relatedProjectId) payload.relatedProjectId = relatedProjectId;
    if (!isProjectManager) {
      if (relatedMeetingId) payload.relatedMeetingId = relatedMeetingId;
      if (relatedMemberId) payload.relatedMemberId = relatedMemberId;
    }

    setIsSubmitting(true);
    try {
      await api.post('/accounts/transactions', payload);
      toast?.showSuccess?.('Transaction recorded in general ledger.');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.status === 403 || err.code === 'FORBIDDEN') {
        setApiError('Access denied: You do not have permission to post this transaction.');
      } else if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
      } else {
        setApiError(err.message || 'Failed to record transaction. Please verify inputs.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCategoryChoices = type === 'Income' ? MANUAL_INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const inputClass = (hasError) =>
    `w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
      hasError ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
    }`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isProjectManager ? 'Add Project Expense' : 'Record General Ledger Transaction'}
      subtitle="Post income or expense entries, link club initiatives, and attach supporting bills."
      size="custom"
      maxWidth="1120px"
      bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
        {/* Independently Scrollable Two-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
          {/* LEFT COLUMN (62%) */}
          <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
            {apiError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{apiError}</span>
              </div>
            )}

            {/* SECTION 1: TRANSACTION CLASSIFICATION */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                TRANSACTION DETAILS
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                <div>
                  <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Transaction Type <span className="text-red-500">*</span>
                  </label>
                  {isProjectManager ? (
                    <div className="h-[40px] px-3.5 bg-slate-100 border border-slate-300 rounded-[10px] text-[14px] font-semibold text-slate-700 flex items-center">
                      Expense (Project Locked)
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 h-[40px]">
                      <button
                        type="button"
                        onClick={() => setType('Income')}
                        className={`px-3 text-[14px] font-semibold rounded-[10px] border transition-colors ${
                          type === 'Income'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        + Income
                      </button>
                      <button
                        type="button"
                        onClick={() => setType('Expense')}
                        className={`px-3 text-[14px] font-semibold rounded-[10px] border transition-colors ${
                          type === 'Expense'
                            ? 'bg-rose-50 border-rose-500 text-rose-800'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        - Expense
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="txn-category" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="txn-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    className={inputClass(errors.category)}
                  >
                    {currentCategoryChoices.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {errors.category && <p className="text-xs text-red-600 font-medium mt-1">{errors.category}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-[14px]">
                <div>
                  <label htmlFor="txn-amount" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Amount in Rupees (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="txn-amount"
                    type="text"
                    placeholder="e.g. 5000"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    required
                    className={inputClass(errors.amount)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Exact rupees (converted to paise).</p>
                  {errors.amount && <p className="text-xs text-red-600 font-medium mt-1">{errors.amount}</p>}
                </div>

                <div>
                  <label htmlFor="txn-date" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Transaction Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="txn-date"
                    type="date"
                    max={todayStr}
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    required
                    className={inputClass(errors.transactionDate)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Cannot be in the future.</p>
                  {errors.transactionDate && <p className="text-xs text-red-600 font-medium mt-1">{errors.transactionDate}</p>}
                </div>

                <div>
                  <label htmlFor="txn-payment-mode" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Payment Mode <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="txn-payment-mode"
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    required
                    className={inputClass(errors.paymentMode)}
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  {errors.paymentMode && <p className="text-xs text-red-600 font-medium mt-1">{errors.paymentMode}</p>}
                </div>
              </div>
            </div>

            {/* SECTION 2: NARRATION & PARTY */}
            <div className="space-y-[14px] pt-2 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                NARRATION & PARTY
              </h3>

              <div>
                <label htmlFor="txn-desc" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Description / Narration <span className="text-red-500">*</span>
                </label>
                <input
                  id="txn-desc"
                  type="text"
                  placeholder="e.g. Refreshments for volunteer orientation"
                  maxLength={250}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  className={inputClass(errors.description)}
                />
                {errors.description && <p className="text-xs text-red-600 font-medium mt-1">{errors.description}</p>}
              </div>

              <div>
                <label htmlFor="txn-payer-payee" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  {type === 'Income' ? 'Payer Name (Donor / Sponsor)' : 'Payee / Vendor Name'}
                </label>
                <input
                  id="txn-payer-payee"
                  type="text"
                  placeholder={type === 'Income' ? 'e.g. Rotary Foundation' : 'e.g. Apex Printers'}
                  maxLength={120}
                  value={payerPayee}
                  onChange={(e) => setPayerPayee(e.target.value)}
                  className={inputClass(errors.payerPayee)}
                />
                {errors.payerPayee && <p className="text-xs text-red-600 font-medium mt-1">{errors.payerPayee}</p>}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (38%, Light Grey Panel) */}
          <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
            {/* 1. AMOUNT PREVIEW */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                AMOUNT PREVIEW (PAISE SAFE)
              </span>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500">Converted:</span>
                <span className="font-bold font-mono text-base text-slate-900">
                  {parsedAmountPaise !== null ? formatCurrency(parsedAmountPaise) : '—'}
                </span>
              </div>
              {parsedAmountPaise !== null && (
                <span className="text-[11px] text-emerald-700 font-mono block text-right">
                  {parsedAmountPaise} integer paise
                </span>
              )}
            </div>

            {/* 2. ENTITY LINKAGE */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                ENTITY LINKAGE {isProjectManager && <span className="text-red-500">(Project Mandatory)</span>}
              </span>

              <div>
                <label htmlFor="txn-project" className="block text-[13px] font-semibold text-slate-800 mb-1">
                  Linked Project {isProjectManager && <span className="text-red-500">*</span>}
                </label>
                <select
                  id="txn-project"
                  value={relatedProjectId}
                  onChange={(e) => setRelatedProjectId(e.target.value)}
                  required={isProjectManager}
                  className={inputClass(errors.relatedProjectId)}
                >
                  <option value="">None / Not Linked</option>
                  {projectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {errors.relatedProjectId && <p className="text-xs text-red-600 mt-1">{errors.relatedProjectId}</p>}
                {projectsData && projectOptions.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    No projects found.{' '}
                    <Link
                      to="/admin/projects"
                      className="font-medium underline hover:text-amber-900"
                      onClick={onClose}
                    >
                      Create a project first.
                    </Link>
                  </p>
                )}
              </div>

              {!isProjectManager && (
                <>
                  <div>
                    <label htmlFor="txn-meeting" className="block text-[13px] font-semibold text-slate-800 mb-1">
                      Linked Meeting
                    </label>
                    <select
                      id="txn-meeting"
                      value={relatedMeetingId}
                      onChange={(e) => setRelatedMeetingId(e.target.value)}
                      className={inputClass(errors.relatedMeetingId)}
                    >
                      <option value="">None / Not Linked</option>
                      {meetingOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    {meetingsData && meetingOptions.length === 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        No meetings found.{' '}
                        <Link
                          to="/admin/meetings"
                          className="font-medium underline hover:text-amber-900"
                          onClick={onClose}
                        >
                          Schedule a meeting first.
                        </Link>
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="txn-member" className="block text-[13px] font-semibold text-slate-800 mb-1">
                      Linked Member
                    </label>
                    <select
                      id="txn-member"
                      value={relatedMemberId}
                      onChange={(e) => setRelatedMemberId(e.target.value)}
                      className={inputClass(errors.relatedMemberId)}
                    >
                      <option value="">None / Not Linked</option>
                      {memberOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    {membersData && memberOptions.length === 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        No active members found.{' '}
                        <Link
                          to="/admin/members"
                          className="font-medium underline hover:text-amber-900"
                          onClick={onClose}
                        >
                          Register a member first.
                        </Link>
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* 3. SUPPORTING DOCUMENT UPLOAD */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-2.5">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider select-none">
                SUPPORTING DOCUMENT (MAX 5 MB)
              </label>
              {receiptDocumentUrl ? (
                <div className="flex items-center justify-between p-2.5 border border-emerald-200 bg-emerald-50 rounded-lg text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <a
                      href={receiptDocumentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-emerald-800 hover:underline truncate"
                    >
                      Document uploaded (view)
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
                  <label className="cursor-pointer inline-flex items-center gap-1.5 h-[36px] px-3 border border-slate-300 rounded-[10px] text-xs font-medium bg-white text-slate-700 hover:bg-slate-50">
                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                    <span>{isUploading ? `Uploading ${uploadProgress}%...` : 'Upload Receipt / Bill'}</span>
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
              {errors.receipt && <p className="text-xs text-red-600">{errors.receipt}</p>}
            </div>

            {/* 4. IMMUTABILITY INVARIANT */}
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-[10px] text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Accounting Immutability Invariant</p>
              <p className="text-[11px] leading-relaxed">
                General ledger transactions cannot be edited or deleted once created, with the exception of limited narration updates. Numerical mistakes must be corrected by posting an offsetting reversal entry.
              </p>
            </div>
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-500">
            All fields saved locally until you record.
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting || isUploading}>
              {isSubmitting ? 'Recording...' : 'Record Transaction'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default TransactionFormModal;
