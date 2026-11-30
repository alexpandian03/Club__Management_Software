import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import FormField from '../../components/common/FormField.jsx';
import { parseRupeesToPaise } from '../../utils/formatters.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Info } from 'lucide-react';

const CYCLE_OPTIONS = [
  { value: 'Annual', label: 'Annual' },
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Quarterly', label: 'Quarterly' },
  { value: 'Custom', label: 'Custom' }
];

export const PlanFormModal = ({ isOpen, onClose, plan = null, onSuccess }) => {
  const isEdit = Boolean(plan?._id);
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    title: '',
    fiscalYear: '',
    amountRupees: '',
    startDate: '',
    endDate: '',
    cycle: 'Annual',
    description: ''
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const fiscalYearMismatchHint = React.useMemo(() => {
    if (!formData.fiscalYear || !formData.startDate || !formData.endDate) return null;
    const startYear = new Date(formData.startDate).getFullYear();
    const endYear = new Date(formData.endDate).getFullYear();
    const fyMatch = formData.fiscalYear.match(/^(\d{4})/);
    if (!fyMatch || isNaN(startYear) || isNaN(endYear)) return null;
    const baseYear = parseInt(fyMatch[1], 10);
    if (startYear < baseYear || startYear > baseYear + 1 || endYear < baseYear || endYear > baseYear + 2) {
      return `Hint: Plan dates (${startYear}–${endYear}) fall outside typical fiscal year ${formData.fiscalYear} range.`;
    }
    return null;
  }, [formData.fiscalYear, formData.startDate, formData.endDate]);

  useEffect(() => {
    if (isOpen) {
      if (plan) {
        setFormData({
          title: plan.title || '',
          fiscalYear: plan.fiscalYear || '',
          amountRupees: plan.amountPayable ? (plan.amountPayable / 100).toString() : '',
          startDate: plan.startDate ? plan.startDate.slice(0, 10) : '',
          endDate: plan.endDate ? plan.endDate.slice(0, 10) : '',
          cycle: plan.cycle || 'Annual',
          description: plan.description || ''
        });
      } else {
        setFormData({
          title: '',
          fiscalYear: '2026-27',
          amountRupees: '',
          startDate: '',
          endDate: '',
          cycle: 'Annual',
          description: ''
        });
      }
      setErrors({});
      setServerError('');
    }
  }, [isOpen, plan]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.title.trim()) {
      errs.title = 'Title is required';
    }
    if (!formData.fiscalYear.trim()) {
      errs.fiscalYear = 'Fiscal year is required';
    } else if (!/^\d{4}(-\d{2,4})?$/.test(formData.fiscalYear.trim())) {
      errs.fiscalYear = 'Fiscal year format should be e.g. "2026-27" or "2026"';
    }

    if (!formData.amountRupees.trim()) {
      errs.amountRupees = 'Amount is required';
    } else {
      try {
        const paise = parseRupeesToPaise(formData.amountRupees);
        if (paise <= 0) {
          errs.amountRupees = 'Amount must be greater than zero';
        }
      } catch (err) {
        errs.amountRupees = err.message || 'Invalid amount format';
      }
    }

    if (!formData.startDate) {
      errs.startDate = 'Start date is required';
    }
    if (!formData.endDate) {
      errs.endDate = 'End date is required';
    } else if (formData.startDate && formData.endDate <= formData.startDate) {
      errs.endDate = 'End date must be strictly after start date';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    setServerError('');

    try {
      const amountPayable = parseRupeesToPaise(formData.amountRupees);
      const payload = {
        title: formData.title.trim(),
        fiscalYear: formData.fiscalYear.trim(),
        amountPayable,
        startDate: formData.startDate,
        endDate: formData.endDate,
        cycle: formData.cycle,
        description: formData.description.trim()
      };

      if (isEdit) {
        await api.put(`/subscription-plans/${plan._id}`, payload);
        showToast('Subscription plan updated successfully', 'success');
      } else {
        await api.post('/subscription-plans', payload);
        showToast('Subscription plan created successfully', 'success');
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      const message = err.message || 'Failed to save subscription plan';
      if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
      }
      setServerError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
      hasError ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
    }`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
      subtitle="Define membership fee structure, fiscal year, and billing cycle."
      size="custom"
      maxWidth="960px"
      bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
        {/* Independently Scrollable Two-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
          {/* LEFT COLUMN (62%) */}
          <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
            {serverError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-700 font-medium">
                {serverError}
              </div>
            )}

            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                PLAN DETAILS
              </h3>

              <div>
                <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Plan Title <span className="text-red-500">*</span>
                </label>
                <input
                  placeholder="e.g. Annual Regular 2026-27"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  className={inputClass(errors.title)}
                />
                {errors.title && <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                <div>
                  <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Fiscal Year <span className="text-red-500">*</span>
                  </label>
                  <input
                    placeholder="e.g. 2026-27"
                    value={formData.fiscalYear}
                    onChange={(e) => handleChange('fiscalYear', e.target.value)}
                    className={inputClass(errors.fiscalYear)}
                  />
                  {errors.fiscalYear && <p className="text-xs text-red-600 font-medium mt-1">{errors.fiscalYear}</p>}
                </div>

                <div>
                  <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Amount (₹ in Rupees) <span className="text-red-500">*</span>
                  </label>
                  <input
                    placeholder="e.g. 10000"
                    value={formData.amountRupees}
                    onChange={(e) => handleChange('amountRupees', e.target.value)}
                    className={inputClass(errors.amountRupees)}
                  />
                  {errors.amountRupees && <p className="text-xs text-red-600 font-medium mt-1">{errors.amountRupees}</p>}
                </div>

                <div>
                  <label htmlFor="startDate" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => handleChange('startDate', e.target.value)}
                    className={inputClass(errors.startDate)}
                  />
                  {errors.startDate && <p className="text-xs text-red-600 font-medium mt-1">{errors.startDate}</p>}
                </div>

                <div>
                  <label htmlFor="endDate" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    End Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => handleChange('endDate', e.target.value)}
                    className={inputClass(errors.endDate)}
                  />
                  {errors.endDate && <p className="text-xs text-red-600 font-medium mt-1">{errors.endDate}</p>}
                </div>
              </div>

              {fiscalYearMismatchHint && (
                <div className="text-xs text-amber-800 bg-amber-50 p-3 rounded-[10px] border border-amber-200">
                  {fiscalYearMismatchHint}
                </div>
              )}

              <div>
                <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Billing Cycle
                </label>
                <select
                  value={formData.cycle}
                  onChange={(e) => handleChange('cycle', e.target.value)}
                  className={inputClass(false)}
                >
                  {CYCLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Classifies fee commitment frequency (e.g. Annual, Monthly) for this plan.
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (38%, Light Grey Panel) */}
          <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                DESCRIPTION (OPTIONAL)
              </label>
              <textarea
                rows={4}
                className="w-full text-[14px] rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                placeholder="Brief description or terms of this plan..."
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
              />
              {errors.description && <p className="text-xs text-red-600">{errors.description}</p>}
            </div>

            {isEdit && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p>
                  <strong>Note:</strong> Editing a plan only affects future subscription assignments. Existing member subscriptions and payment ledger records remain unchanged.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-500">
            All fields saved locally until you {isEdit ? 'save' : 'create'}.
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              {isEdit ? 'Save Changes' : 'Create Plan'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default PlanFormModal;
