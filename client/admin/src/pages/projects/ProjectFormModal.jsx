import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Upload, X, Loader2, Trash2 } from 'lucide-react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import RichTextEditor from '../../components/common/RichTextEditor.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { parseRupeesToPaise } from '../../utils/formatters.js';

export const computeProjectStatus = (startDate, endDate) => {
  if (!startDate || !endDate) return 'Upcoming';

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const startStr = typeof startDate === 'string' && startDate.includes('T')
    ? startDate.slice(0, 10)
    : String(startDate).slice(0, 10);
  const endStr = typeof endDate === 'string' && endDate.includes('T')
    ? endDate.slice(0, 10)
    : String(endDate).slice(0, 10);

  if (todayStr < startStr) {
    return 'Upcoming';
  } else if (todayStr > endStr) {
    return 'Completed';
  } else {
    return 'Ongoing';
  }
};

export const ProjectFormModal = ({
  isOpen,
  onClose,
  project = null, // null for create, project object for edit
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const isEditing = Boolean(project?._id);

  // Determine if user can toggle website approval (Super Admin / Club Admin)
  const canApproveWebsite =
    user?.roleName === 'Super Admin' ||
    user?.roleName === 'Club Admin' ||
    (hasPermission('*') || (hasPermission('settings:update') && user?.roleName !== 'Project Manager'));

  // Fetch active members for Chairman dropdown
  const { data: membersData, isLoading: isLoadingMembers } = useQuery({
    queryKey: ['active-members-select'],
    queryFn: async () => {
      const res = await api.get('/members', {
        params: { status: 'Active', limit: 100 }
      });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  const memberOptions = (membersData || []).map((m) => ({
    value: m._id,
    label: `${m.firstName || ''} ${m.lastName || ''} (${m.clubRole || m.membershipType || 'Member'})`.trim()
  }));

  const getInitialState = (p) => {
    if (p && p._id) {
      return {
        title: p.title || '',
        category: p.category || '',
        description: p.description || '',
        chairmanId: p.chairmanId?._id || p.chairmanId || '',
        startDate: p.startDate ? new Date(p.startDate).toISOString().slice(0, 10) : '',
        endDate: p.endDate ? new Date(p.endDate).toISOString().slice(0, 10) : '',
        startTime: p.startTime || '',
        endTime: p.endTime || '',
        venue: p.venue || '',
        status: p.status || 'Upcoming',
        recurringSchedule: p.recurringSchedule || 'None',
        remarks: p.remarks || '',
        beneficiaryCount: p.beneficiaryCount || 0,
        manHours: p.manHours || 0,
        sponsors: Array.isArray(p.sponsors) ? p.sponsors : [],
        budgetedIncomeRupees: p.budgetedIncome ? (p.budgetedIncome / 100).toString() : '',
        budgetedExpenseRupees: p.budgetedExpense ? (p.budgetedExpense / 100).toString() : '',
        photos: Array.isArray(p.photos) ? p.photos : [],
        documents: Array.isArray(p.documents) ? p.documents : [],
        isApprovedForWebsite: Boolean(p.isApprovedForWebsite)
      };
    }
    return {
      title: '',
      category: '',
      description: '',
      chairmanId: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      startTime: '',
      endTime: '',
      venue: '',
      status: 'Upcoming',
      recurringSchedule: 'None',
      remarks: '',
      beneficiaryCount: 0,
      manHours: 0,
      sponsors: [],
      budgetedIncomeRupees: '',
      budgetedExpenseRupees: '',
      photos: [],
      documents: [],
      isApprovedForWebsite: false
    };
  };

  // Form State
  const [formData, setFormData] = useState(() => getInitialState(project));

  // Automated project status based on selected dates
  const computedStatus = computeProjectStatus(formData.startDate, formData.endDate);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [recordToAccounts, setRecordToAccounts] = useState(false);

  // Sponsors inline add state
  const [newSponsorName, setNewSponsorName] = useState('');

  // Upload refs and state
  const photoInputRef = useRef(null);
  const docInputRef = useRef(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [mediaError, setMediaError] = useState('');

  // Pre-fill on edit or modal open
  useEffect(() => {
    setFormData(getInitialState(project));
    setErrors({});
    setApiError('');
    setNewSponsorName('');
    setMediaError('');
    setRecordToAccounts(false);
  }, [project, isEditing, isOpen]);

  const validate = () => {
    const errs = {};
    if (!formData.title?.trim()) errs.title = 'Project title is required';
    if (!formData.description?.trim()) errs.description = 'Project description is required';
    if (!formData.chairmanId) errs.chairmanId = 'Project chairman is required';
    if (!formData.startDate) errs.startDate = 'Start date is required';
    if (!formData.endDate) errs.endDate = 'End date is required';
    if (!formData.venue?.trim()) errs.venue = 'Venue is required';

    if (formData.startDate && formData.endDate && new Date(formData.endDate) < new Date(formData.startDate)) {
      errs.endDate = 'End date cannot be earlier than start date';
    }

    if (formData.startDate === formData.endDate && formData.startTime && formData.endTime) {
      if (formData.endTime <= formData.startTime) {
        errs.endTime = 'End time must be after start time on the same date';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAddSponsor = () => {
    if (!newSponsorName.trim() || formData.sponsors.length >= 20) return;
    setFormData((prev) => ({
      ...prev,
      sponsors: [...prev.sponsors, { name: newSponsorName.trim(), logoUrl: '', description: '' }]
    }));
    setNewSponsorName('');
  };

  const handleRemoveSponsor = (indexToRemove) => {
    setFormData((prev) => ({
      ...prev,
      sponsors: prev.sponsors.filter((_, idx) => idx !== indexToRemove)
    }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError('');

    if (formData.photos.length >= 10) {
      setMediaError('Maximum 10 photos allowed.');
      if (photoInputRef.current) photoInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMediaError('Photo size exceeds 5 MB limit.');
      if (photoInputRef.current) photoInputRef.current.value = '';
      return;
    }

    const uploadPayload = new FormData();
    uploadPayload.append('file', file);
    uploadPayload.append('folder', 'projects');

    setIsUploadingPhoto(true);
    try {
      const res = await api.post('/uploads', uploadPayload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data?.data?.url;
      if (url) {
        setFormData((prev) => ({ ...prev, photos: [...prev.photos, url] }));
      }
    } catch (err) {
      setMediaError(err.message || 'Failed to upload photo');
    } finally {
      setIsUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError('');

    if (formData.documents.length >= 10) {
      setMediaError('Maximum 10 documents allowed.');
      if (docInputRef.current) docInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMediaError('Document size exceeds 5 MB limit.');
      if (docInputRef.current) docInputRef.current.value = '';
      return;
    }

    const uploadPayload = new FormData();
    uploadPayload.append('file', file);
    uploadPayload.append('folder', 'projects');

    setIsUploadingDoc(true);
    try {
      const res = await api.post('/uploads', uploadPayload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data?.data?.url;
      if (url) {
        setFormData((prev) => ({ ...prev, documents: [...prev.documents, url] }));
      }
    } catch (err) {
      setMediaError(err.message || 'Failed to upload document');
    } finally {
      setIsUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (index) => {
    setFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, idx) => idx !== index)
    }));
  };

  const handleRemoveDoc = (index) => {
    setFormData((prev) => ({
      ...prev,
      documents: prev.documents.filter((_, idx) => idx !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    // Parse rupees to paise using string math
    let budgetedIncomePaise = 0;
    if (formData.budgetedIncomeRupees && formData.budgetedIncomeRupees.trim()) {
      try {
        budgetedIncomePaise = parseRupeesToPaise(formData.budgetedIncomeRupees);
      } catch (err) {
        setErrors((prev) => ({ ...prev, budgetedIncomeRupees: err.message }));
        return;
      }
    }

    let budgetedExpensePaise = 0;
    if (formData.budgetedExpenseRupees && formData.budgetedExpenseRupees.trim()) {
      try {
        budgetedExpensePaise = parseRupeesToPaise(formData.budgetedExpenseRupees);
      } catch (err) {
        setErrors((prev) => ({ ...prev, budgetedExpenseRupees: err.message }));
        return;
      }
    }

    const payload = {
      title: formData.title.trim(),
      category: formData.category.trim(),
      description: formData.description,
      chairmanId: formData.chairmanId,
      startDate: formData.startDate,
      endDate: formData.endDate,
      startTime: formData.startTime || '',
      endTime: formData.endTime || '',
      venue: formData.venue.trim(),
      status: computedStatus,
      recurringSchedule: formData.recurringSchedule,
      remarks: formData.remarks?.trim() || '',
      beneficiaryCount: Number(formData.beneficiaryCount) || 0,
      manHours: Number(formData.manHours) || 0,
      sponsors: formData.sponsors.filter((s) => s.name?.trim()),
      budgetedIncome: budgetedIncomePaise,
      budgetedExpense: budgetedExpensePaise,
      photos: formData.photos,
      documents: formData.documents
    };

    if (canApproveWebsite) {
      payload.isApprovedForWebsite = formData.isApprovedForWebsite;
    }

    setIsSubmitting(true);
    try {
      const projectRes = isEditing
        ? await api.put(`/projects/${project._id}`, payload)
        : await api.post('/projects', payload);

      const savedProjectId = projectRes?.data?.data?._id || project?._id;
      if (recordToAccounts && savedProjectId) {
        const todayKolkata = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(new Date());

        const txPromises = [];
        if (budgetedIncomePaise > 0 && hasPermission('accounts:manage')) {
          txPromises.push(
            api.post('/accounts/transactions', {
              type: 'Income',
              category: 'Project',
              amount: budgetedIncomePaise,
              paymentMode: 'Other',
              transactionDate: todayKolkata,
              description: `Project income: ${payload.title}`,
              relatedProjectId: savedProjectId
            })
          );
        }
        if (
          budgetedExpensePaise > 0 &&
          (hasPermission('accounts:manage') || hasPermission('project_expense_create'))
        ) {
          txPromises.push(
            api.post('/accounts/transactions', {
              type: 'Expense',
              category: 'Project',
              amount: budgetedExpensePaise,
              paymentMode: 'Other',
              transactionDate: todayKolkata,
              description: `Project expense: ${payload.title}`,
              relatedProjectId: savedProjectId
            })
          );
        }

        if (txPromises.length > 0) {
          await Promise.all(txPromises);
          queryClient.invalidateQueries({ queryKey: ['accounts-transactions'] });
          queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
          queryClient.invalidateQueries({ queryKey: ['project-detail', savedProjectId] });
          queryClient.invalidateQueries({ queryKey: ['project-finances', savedProjectId] });
        }
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.code === 'PROJECT_LOCKED_APPROVED') {
        setApiError('This project is approved for the public website and cannot be modified by Project Managers.');
      } else if (err.code === 'CANNOT_APPROVE_PROJECT') {
        setApiError('Only Club Admin or Super Admin may approve projects for website display.');
      } else if (err.details && Array.isArray(err.details)) {
        const fieldErrors = {};
        err.details.forEach((d) => {
          if (d.field) fieldErrors[d.field] = d.message;
        });
        setErrors(fieldErrors);
      } else {
        setApiError(err.message || 'Failed to save project. Please check your inputs.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Community Project' : 'Add New Community Project'}
      subtitle="Update details, schedule, partners and website visibility."
      size="custom"
      maxWidth="1120px"
      bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
        {/* Scrollable Two-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
          {/* LEFT COLUMN (about 62%) */}
          <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
            {apiError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-700 font-medium">
                {apiError}
              </div>
            )}

            {/* SECTION 1: PROJECT DETAILS */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                PROJECT DETAILS
              </h3>

              <div>
                <label htmlFor="project-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Project title <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <input
                  id="project-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Free Eye Camp"
                  maxLength={120}
                  required
                  aria-invalid={Boolean(errors.title)}
                  className={`w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                    errors.title ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                  }`}
                />
                {errors.title && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                <div>
                  <label htmlFor="project-chairman" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Project chairman <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="project-chairman"
                    value={formData.chairmanId}
                    onChange={(e) => setFormData({ ...formData, chairmanId: e.target.value })}
                    required
                    aria-invalid={Boolean(errors.chairmanId)}
                    className={`w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.chairmanId ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  >
                    <option value="" disabled>
                      {isLoadingMembers ? 'Loading members...' : 'Select active member'}
                    </option>
                    {memberOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500 mt-1">
                    Only active club members can chair initiatives.
                  </p>
                  {errors.chairmanId && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.chairmanId}</p>
                  )}
                  {!isLoadingMembers && memberOptions.length === 0 && (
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

                <div>
                  <label htmlFor="project-category" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Category
                  </label>
                  <input
                    id="project-category"
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Health"
                    maxLength={100}
                    aria-invalid={Boolean(errors.category)}
                    className={`w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.category ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.category && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.category}</p>
                  )}
                </div>
              </div>
            </div>

            {/* SECTION 2: SCHEDULE & VENUE */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                SCHEDULE & VENUE
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-[14px]">
                <div>
                  <label htmlFor="project-start-date" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Start date <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="project-start-date"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required
                    aria-invalid={Boolean(errors.startDate)}
                    className={`w-full h-[40px] px-3 text-[14px] bg-white border rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.startDate ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.startDate && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.startDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="project-end-date" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    End date <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="project-end-date"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required
                    aria-invalid={Boolean(errors.endDate)}
                    className={`w-full h-[40px] px-3 text-[14px] bg-white border rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.endDate ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.endDate && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.endDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="project-start-time" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Start time
                  </label>
                  <input
                    id="project-start-time"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    aria-invalid={Boolean(errors.startTime)}
                    className={`w-full h-[40px] px-3 text-[14px] bg-white border rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.startTime ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.startTime && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.startTime}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="project-end-time" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    End time
                  </label>
                  <input
                    id="project-end-time"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    aria-invalid={Boolean(errors.endTime)}
                    className={`w-full h-[40px] px-3 text-[14px] bg-white border rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                      errors.endTime ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.endTime && (
                    <p className="text-xs text-red-600 font-medium mt-1">{errors.endTime}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="project-venue" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Physical venue / location <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <input
                  id="project-venue"
                  type="text"
                  value={formData.venue}
                  onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                  placeholder="Trichy"
                  maxLength={150}
                  required
                  aria-invalid={Boolean(errors.venue)}
                  className={`w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
                    errors.venue ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
                  }`}
                />
                {errors.venue && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.venue}</p>
                )}
              </div>

              <div>
                <label htmlFor="project-recurring" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Recurring schedule
                </label>
                <select
                  id="project-recurring"
                  value={formData.recurringSchedule}
                  onChange={(e) => setFormData({ ...formData, recurringSchedule: e.target.value })}
                  className="w-full h-[40px] px-3.5 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors"
                >
                  <option value="None">None</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Yearly">Yearly</option>
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Note: Label only in Phase 1.
                </p>
              </div>
            </div>

            {/* SECTION 3: PROJECT DESCRIPTION */}
            <div className="space-y-[14px]">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                PROJECT DESCRIPTION
              </h3>

              <div>
                <label htmlFor="project-description" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Project narrative <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <RichTextEditor
                  id="project-description"
                  value={formData.description}
                  onChange={(html) => setFormData({ ...formData, description: html })}
                  placeholder="Describe the purpose, beneficiaries and activities of this project..."
                  minHeight="140px"
                  error={errors.description}
                />
                <p className="text-xs text-slate-500 mt-1">
                  Required. This text appears on the public showcase if approved.
                </p>
                {errors.description && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.description}</p>
                )}
              </div>
            </div>

            {/* SECTION 4: IMPACT & FINANCIAL BUDGETS (OPTIONAL) */}
            <div className="space-y-[14px] pt-2 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                IMPACT & BUDGET (OPTIONAL)
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-[14px]">
                <div>
                  <label htmlFor="project-beneficiaries" className="block text-xs font-semibold text-slate-700 mb-1 select-none">
                    Beneficiary count
                  </label>
                  <input
                    id="project-beneficiaries"
                    type="number"
                    min="0"
                    step="1"
                    value={formData.beneficiaryCount}
                    onChange={(e) => setFormData({ ...formData, beneficiaryCount: e.target.value })}
                    placeholder="0"
                    className="w-full h-[40px] px-3 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="project-manhours" className="block text-xs font-semibold text-slate-700 mb-1 select-none">
                    Volunteer man-hours
                  </label>
                  <input
                    id="project-manhours"
                    type="number"
                    min="0"
                    step="0.25"
                    value={formData.manHours}
                    onChange={(e) => setFormData({ ...formData, manHours: e.target.value })}
                    placeholder="0.0"
                    className="w-full h-[40px] px-3 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="project-budget-income" className="block text-xs font-semibold text-slate-700 mb-1 select-none">
                    Budgeted Income (₹)
                  </label>
                  <input
                    id="project-budget-income"
                    type="text"
                    value={formData.budgetedIncomeRupees}
                    onChange={(e) => setFormData({ ...formData, budgetedIncomeRupees: e.target.value })}
                    placeholder="0.00"
                    className="w-full h-[40px] px-3 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Target fundraising</p>
                </div>

                <div>
                  <label htmlFor="project-budget-expense" className="block text-xs font-semibold text-slate-700 mb-1 select-none">
                    Budgeted Expense (₹)
                  </label>
                  <input
                    id="project-budget-expense"
                    type="text"
                    value={formData.budgetedExpenseRupees}
                    onChange={(e) => setFormData({ ...formData, budgetedExpenseRupees: e.target.value })}
                    placeholder="0.00"
                    className="w-full h-[40px] px-3 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Planned expenditure</p>
                </div>
              </div>

              {(hasPermission('accounts:manage') || hasPermission('project_expense_create')) && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recordToAccounts}
                    onChange={(e) => setRecordToAccounts(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    <strong className="font-semibold text-slate-900 block">
                      Also record these income &amp; expense amounts in Accounts (General Ledger)
                    </strong>
                    Posts Project Income (if &gt; 0) and Project Expense (if &gt; 0) to the Accounts page and Dashboard.
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN (about 38%, Light Grey Panel) */}
          <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
            {/* 1. STATUS */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                STATUS
              </h4>
              <div className="p-3.5 bg-white border border-slate-200 rounded-[10px]">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-slate-900">Lifecycle status</span>
                  <StatusBadge status={computedStatus} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Auto-computed from dates.
                </p>
              </div>
            </div>

            {/* 2. SPONSORS */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  SPONSORS
                </h4>
                <span className="text-xs text-slate-500 font-medium">
                  {formData.sponsors.length} / 20
                </span>
              </div>

              {formData.sponsors.length === 0 ? (
                <div className="p-3 bg-white border border-dashed border-slate-200 rounded-[10px] text-xs text-slate-500 text-center">
                  No sponsors added yet. Add institutional partners or grantors.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {formData.sponsors.map((sponsor, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-white border border-slate-200 rounded-[10px] flex items-center justify-between gap-2 group transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 truncate">
                          {sponsor.name}
                        </p>
                        {sponsor.description && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {sponsor.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSponsor(idx)}
                        className="text-slate-400 hover:text-red-600 p-1 rounded transition-colors shrink-0"
                        title="Remove sponsor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Sponsor Input Row */}
              {formData.sponsors.length < 20 && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newSponsorName}
                    onChange={(e) => setNewSponsorName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSponsor();
                      }
                    }}
                    placeholder="Sponsor name"
                    maxLength={100}
                    className="flex-1 h-[38px] px-3 text-[13px] bg-white border border-slate-300 rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddSponsor}
                    disabled={!newSponsorName.trim()}
                    className="h-[38px] px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-[10px] text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    + Add
                  </button>
                </div>
              )}
            </div>

            {/* 3. MEDIA (Photos & Documents) */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                MEDIA
              </h4>

              {mediaError && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-600">
                  {mediaError}
                </div>
              )}

              {/* Photos Card */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-[10px] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[14px] font-semibold text-slate-900">
                      Photos <span className="text-xs font-normal text-slate-500">{formData.photos.length} / 10</span>
                    </div>
                    <p className="text-xs text-slate-500">Gallery showcase</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={isUploadingPhoto || formData.photos.length >= 10}
                    className="h-[34px] px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-[10px] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                  >
                    {isUploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Upload</span>
                  </button>
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />

                {formData.photos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {formData.photos.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative group rounded-lg overflow-hidden border border-slate-200 aspect-square bg-slate-100"
                      >
                        <img
                          src={url}
                          alt={`Project showcase ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute top-1 right-1 p-0.5 bg-slate-900/80 text-white rounded-full hover:bg-red-600 transition-colors"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Documents Card */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-[10px] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[14px] font-semibold text-slate-900">
                      Documents <span className="text-xs font-normal text-slate-500">{formData.documents.length} / 10</span>
                    </div>
                    <p className="text-xs text-slate-500">Reports, approvals, proposals</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    disabled={isUploadingDoc || formData.documents.length >= 10}
                    className="h-[34px] px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-[10px] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                  >
                    {isUploadingDoc ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Upload</span>
                  </button>
                </div>
                <input
                  ref={docInputRef}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  onChange={handleDocUpload}
                  className="hidden"
                />

                {formData.documents.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {formData.documents.map((url, idx) => {
                      const fileName = url.split('/').pop() || `Document ${idx + 1}`;
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 bg-slate-50 rounded-lg text-xs border border-slate-200 gap-2"
                        >
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate font-medium text-slate-800 hover:underline flex-1"
                            title={fileName}
                          >
                            {fileName}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveDoc(idx)}
                            className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors shrink-0"
                            title="Remove document"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 4. INTERNAL REMARKS (PRIVATE) */}
            <div>
              <label htmlFor="project-remarks" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                INTERNAL REMARKS (PRIVATE)
              </label>
              <textarea
                id="project-remarks"
                rows={3}
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                placeholder="Administrative remarks, donor acknowledgments..."
                maxLength={500}
                className="w-full text-[14px] border border-slate-300 rounded-[10px] p-3 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white text-slate-900 placeholder:text-slate-400"
              />
              <p className="text-xs text-slate-500 mt-1">
                Never displayed publicly or on the website.
              </p>
            </div>

            {/* 5. WEBSITE DISPLAY APPROVAL TOGGLE */}
            <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <label htmlFor="project-website-approval" className="text-[14px] font-semibold text-slate-900 block cursor-pointer select-none">
                    Approved for public website display
                  </label>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {canApproveWebsite
                      ? 'Publishes the narrative, gallery and sponsors to the public showcase.'
                      : 'Only Club Admin or Super Admin may approve projects for website display. Once approved, the project is locked from Project Manager editing.'}
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    id="project-website-approval"
                    type="checkbox"
                    checked={formData.isApprovedForWebsite}
                    onChange={(e) => setFormData({ ...formData, isApprovedForWebsite: e.target.checked })}
                    disabled={!canApproveWebsite}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-slate-900/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed"></div>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-500">
            All fields saved locally until you {isEditing ? 'update' : 'create'}.
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving Project...' : isEditing ? 'Update Project' : 'Create Project'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default ProjectFormModal;
