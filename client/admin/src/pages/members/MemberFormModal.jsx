import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import ImageUpload from '../../components/common/ImageUpload.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { Plus, Trash2, AlertCircle, ShieldCheck } from 'lucide-react';

const MEMBERSHIP_TYPE_OPTIONS = [
  { value: 'Regular', label: 'Regular' },
  { value: 'Charter', label: 'Charter Member' },
  { value: 'Life', label: 'Life Member' },
  { value: 'Honorary', label: 'Honorary' },
  { value: 'Associate', label: 'Associate' }
];

const CLUB_ROLE_OPTIONS = [
  { value: 'President', label: 'President' },
  { value: 'Vice President', label: 'Vice President' },
  { value: 'Treasurer', label: 'Treasurer' },
  { value: 'Secretary', label: 'Secretary' },
  { value: 'Member', label: 'Member' }
];

const formatDateForInput = (d) => {
  if (!d) return '';
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return '';
    return date.toISOString().split('T')[0];
  } catch {
    return '';
  }
};

export const MemberFormModal = ({
  isOpen,
  onClose,
  member = null,
  onSuccess
}) => {
  const { addToast } = useToast();
  const isEditMode = Boolean(member && member._id);

  // Form State
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    title: '',
    clubRole: 'Member',
    phone: '',
    email: '',
    dateOfBirth: '',
    address: '',
    businessName: '',
    businessClassification: '',
    membershipType: 'Regular',
    joiningDate: '',
    profilePhotoUrl: '',
    isApprovedForWebsite: false,
    emailOptOut: false
  });

  const [customFields, setCustomFields] = useState([]);

  // Dirty State & Validation
  const [isDirty, setIsDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Initialize or reset form values
  useEffect(() => {
    if (isOpen) {
      if (member) {
        setFormData({
          firstName: member.firstName || '',
          lastName: member.lastName || '',
          title: member.title || '',
          clubRole: member.clubRole || 'Member',
          phone: member.phone || '',
          email: member.email || '',
          dateOfBirth: formatDateForInput(member.dateOfBirth),
          address: member.address || '',
          businessName: member.businessName || '',
          businessClassification: member.businessClassification || '',
          membershipType: member.membershipType || 'Regular',
          joiningDate: formatDateForInput(member.joiningDate),
          profilePhotoUrl: member.profilePhotoUrl || '',
          isApprovedForWebsite: Boolean(member.isApprovedForWebsite),
          emailOptOut: Boolean(member.emailOptOut)
        });
        setCustomFields(
          Array.isArray(member.customFields)
            ? member.customFields.map((cf) => ({
                key: cf.key || '',
                label: cf.label || '',
                value: cf.value || ''
              }))
            : []
        );
      } else {
        setFormData({
          firstName: '',
          lastName: '',
          title: '',
          clubRole: 'Member',
          phone: '',
          email: '',
          dateOfBirth: '',
          address: '',
          businessName: '',
          businessClassification: '',
          membershipType: 'Regular',
          joiningDate: formatDateForInput(new Date()),
          profilePhotoUrl: '',
          isApprovedForWebsite: false,
          emailOptOut: false
        });
        setCustomFields([]);
      }
      setIsDirty(false);
      setErrors({});
      setShowDiscardConfirm(false);
    }
  }, [isOpen, member]);

  if (!isOpen) return null;

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  // Custom Fields Handlers
  const handleAddCustomField = () => {
    setCustomFields((prev) => [...prev, { key: '', label: '', value: '' }]);
    setIsDirty(true);
  };

  const handleUpdateCustomField = (idx, field, value) => {
    setCustomFields((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      if (field === 'label' && !updated[idx].key) {
        updated[idx].key = value
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .slice(0, 30);
      }
      return updated;
    });
    setIsDirty(true);
  };

  const handleRemoveCustomField = (idx) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== idx));
    setIsDirty(true);
  };

  const validateClient = () => {
    const errs = {};
    if (!formData.firstName.trim()) errs.firstName = 'First name is required';
    if (!formData.lastName.trim()) errs.lastName = 'Last name is required';
    if (!formData.phone.trim()) errs.phone = 'Phone number is required';

    if (formData.email && formData.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        errs.email = 'Invalid email address format';
      }
    }

    if (formData.firstName.length > 50) errs.firstName = 'First name cannot exceed 50 characters';
    if (formData.lastName.length > 50) errs.lastName = 'Last name cannot exceed 50 characters';
    if (formData.title.length > 50) errs.title = 'Title cannot exceed 50 characters';
    if (formData.clubRole.length > 50) errs.clubRole = 'Club role cannot exceed 50 characters';
    if (formData.address.length > 300) errs.address = 'Address cannot exceed 300 characters';
    if (formData.businessName.length > 100) errs.businessName = 'Business name cannot exceed 100 characters';
    if (formData.businessClassification.length > 100) errs.businessClassification = 'Classification cannot exceed 100 characters';

    return errs;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const clientErrs = validateClient();
    if (Object.keys(clientErrs).length > 0) {
      setErrors(clientErrs);
      return;
    }

    setErrors({});
    setIsSaving(true);

    const payload = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      title: formData.title.trim(),
      clubRole: formData.clubRole.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim() ? formData.email.trim().toLowerCase() : null,
      dateOfBirth: formData.dateOfBirth || null,
      address: formData.address.trim(),
      businessName: formData.businessName.trim(),
      businessClassification: formData.businessClassification.trim(),
      membershipType: formData.membershipType,
      joiningDate: formData.joiningDate || null,
      profilePhotoUrl: formData.profilePhotoUrl || '',
      customFields: customFields
        .filter((cf) => cf.label.trim())
        .map((cf) => ({
          key: (cf.key || cf.label).toLowerCase().replace(/[^a-z0-9]/g, '_'),
          label: cf.label.trim(),
          value: (cf.value || '').trim()
        })),
      isApprovedForWebsite: Boolean(formData.isApprovedForWebsite),
      emailOptOut: Boolean(formData.emailOptOut)
    };

    try {
      if (isEditMode) {
        await api.put(`/members/${member._id}`, payload);
        addToast({
          type: 'success',
          title: 'Member Updated',
          message: `${payload.firstName} ${payload.lastName} was successfully updated.`
        });
      } else {
        await api.post('/members', payload);
        addToast({
          type: 'success',
          title: 'Member Registered',
          message: `${payload.firstName} ${payload.lastName} has been added to the member roster.`
        });
      }

      setIsDirty(false);
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.status === 409 || err.code === 'CONFLICT') {
        setErrors((prev) => ({
          ...prev,
          email: err.message || 'A member with this email address already exists.'
        }));
      } else if (err.details && Array.isArray(err.details)) {
        const fieldMap = {};
        err.details.forEach((d) => {
          if (d.field) fieldMap[d.field] = d.message;
        });
        setErrors(fieldMap);
      } else {
        addToast({
          type: 'error',
          title: 'Save Failed',
          message: err.message || 'An error occurred while saving the member.'
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAttemptClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const inputClass = (hasError) =>
    `w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors disabled:bg-slate-100 disabled:text-slate-400 ${
      hasError ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
    }`;

  return (
    <>
      <Modal
        isOpen={isOpen && !showDiscardConfirm}
        onClose={handleAttemptClose}
        title={isEditMode ? `Edit Member: ${formData.firstName} ${formData.lastName}` : 'Register New Member'}
        subtitle="Manage personal contact details, membership tier, custom fields, and directory visibility."
        size="custom"
        maxWidth="1120px"
        bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
      >
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
          {/* Independently Scrollable Two-Column Body */}
          <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
            {/* LEFT COLUMN (62%) */}
            <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
              {/* SECTION 1: PERSONAL INFORMATION */}
              <div className="space-y-[14px]">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  PERSONAL INFORMATION
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  <div>
                    <label htmlFor="member-first-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      First Name <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="member-first-name"
                      type="text"
                      value={formData.firstName}
                      onChange={(e) => handleFieldChange('firstName', e.target.value)}
                      placeholder="e.g. Ramesh"
                      maxLength={50}
                      disabled={isSaving}
                      className={inputClass(errors.firstName)}
                    />
                    {errors.firstName && <p className="text-xs text-red-600 font-medium mt-1">{errors.firstName}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-last-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Last Name <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="member-last-name"
                      type="text"
                      value={formData.lastName}
                      onChange={(e) => handleFieldChange('lastName', e.target.value)}
                      placeholder="e.g. Kulkarni"
                      maxLength={50}
                      disabled={isSaving}
                      className={inputClass(errors.lastName)}
                    />
                    {errors.lastName && <p className="text-xs text-red-600 font-medium mt-1">{errors.lastName}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-phone" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Primary Phone <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="member-phone"
                      type="text"
                      value={formData.phone}
                      onChange={(e) => handleFieldChange('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      disabled={isSaving}
                      className={inputClass(errors.phone)}
                    />
                    {errors.phone && <p className="text-xs text-red-600 font-medium mt-1">{errors.phone}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-email" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Email Address
                    </label>
                    <input
                      id="member-email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="ramesh@example.org"
                      disabled={isSaving}
                      className={inputClass(errors.email)}
                    />
                    {errors.email && <p className="text-xs text-red-600 font-medium mt-1">{errors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Honorific Title
                    </label>
                    <input
                      id="member-title"
                      type="text"
                      value={formData.title}
                      onChange={(e) => handleFieldChange('title', e.target.value)}
                      placeholder="e.g. Dr., Rtn., Lion, Prof."
                      maxLength={50}
                      disabled={isSaving}
                      className={inputClass(errors.title)}
                    />
                    {errors.title && <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-club-role" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Club Leadership Role
                    </label>
                    <select
                      id="member-club-role"
                      value={formData.clubRole || 'Member'}
                      onChange={(e) => handleFieldChange('clubRole', e.target.value)}
                      disabled={isSaving}
                      className={inputClass(errors.clubRole)}
                    >
                      {CLUB_ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      {formData.clubRole &&
                        !CLUB_ROLE_OPTIONS.some((opt) => opt.value === formData.clubRole) && (
                          <option value={formData.clubRole}>{formData.clubRole}</option>
                        )}
                    </select>
                    {errors.clubRole && <p className="text-xs text-red-600 font-medium mt-1">{errors.clubRole}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-dob" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Date of Birth
                    </label>
                    <input
                      id="member-dob"
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => handleFieldChange('dateOfBirth', e.target.value)}
                      disabled={isSaving}
                      className={inputClass(errors.dateOfBirth)}
                    />
                    {errors.dateOfBirth && <p className="text-xs text-red-600 font-medium mt-1">{errors.dateOfBirth}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="member-address" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Residential / Postal Address
                  </label>
                  <textarea
                    id="member-address"
                    rows={2}
                    value={formData.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    placeholder="Registered street address and city..."
                    maxLength={300}
                    disabled={isSaving}
                    className={`w-full px-3.5 py-2.5 text-[14px] rounded-[10px] border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 ${
                      errors.address ? 'border-red-500' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {errors.address && <p className="text-xs text-red-600 font-medium mt-1">{errors.address}</p>}
                </div>
              </div>

              {/* SECTION 2: PROFESSIONAL & MEMBERSHIP */}
              <div className="space-y-[14px] pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  PROFESSIONAL & MEMBERSHIP
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  <div>
                    <label htmlFor="member-business-name" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Business / Enterprise Name
                    </label>
                    <input
                      id="member-business-name"
                      type="text"
                      value={formData.businessName}
                      onChange={(e) => handleFieldChange('businessName', e.target.value)}
                      placeholder="e.g. Apex Engineering Ltd."
                      maxLength={100}
                      disabled={isSaving}
                      className={inputClass(errors.businessName)}
                    />
                    {errors.businessName && <p className="text-xs text-red-600 font-medium mt-1">{errors.businessName}</p>}
                  </div>

                  <div>
                    <label htmlFor="member-business-class" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Business Classification
                    </label>
                    <input
                      id="member-business-class"
                      type="text"
                      value={formData.businessClassification}
                      onChange={(e) => handleFieldChange('businessClassification', e.target.value)}
                      placeholder="e.g. Civil Construction, Pediatrics"
                      maxLength={100}
                      disabled={isSaving}
                      className={inputClass(errors.businessClassification)}
                    />
                    {errors.businessClassification && (
                      <p className="text-xs text-red-600 font-medium mt-1">{errors.businessClassification}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="member-tier" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Membership Tier <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="member-tier"
                      value={formData.membershipType}
                      onChange={(e) => handleFieldChange('membershipType', e.target.value)}
                      disabled={isSaving}
                      className={inputClass(errors.membershipType)}
                    >
                      {MEMBERSHIP_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    {errors.membershipType && (
                      <p className="text-xs text-red-600 font-medium mt-1">{errors.membershipType}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="member-joining-date" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Induction / Joining Date
                    </label>
                    <input
                      id="member-joining-date"
                      type="date"
                      value={formData.joiningDate}
                      onChange={(e) => handleFieldChange('joiningDate', e.target.value)}
                      disabled={isSaving}
                      className={inputClass(errors.joiningDate)}
                    />
                    {errors.joiningDate && (
                      <p className="text-xs text-red-600 font-medium mt-1">{errors.joiningDate}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (38%, Light Grey Panel) */}
            <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
              {/* 1. PROFILE PORTRAIT */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                <ImageUpload
                  label="Profile Portrait"
                  value={formData.profilePhotoUrl}
                  onChange={(url) => handleFieldChange('profilePhotoUrl', url)}
                  folder="members"
                  helperText="Clear portrait photo. JPG, PNG, or WebP up to 5 MB."
                  disabled={isSaving}
                  error={errors.profilePhotoUrl}
                />
              </div>

              {/* 2. CUSTOM FIELDS */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    CUSTOM FIELDS
                  </h4>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={Plus}
                    onClick={handleAddCustomField}
                    disabled={isSaving}
                  >
                    Add Custom Field
                  </Button>
                </div>

                {customFields.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2 text-center border border-dashed border-slate-200 rounded-[10px]">
                    No custom metadata attributes recorded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {customFields.map((cf, idx) => (
                      <div key={`cf-row-${idx}`} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={cf.label}
                          onChange={(e) => handleUpdateCustomField(idx, 'label', e.target.value)}
                          placeholder="Field Label (e.g. Blood Group)"
                          disabled={isSaving}
                          className="w-2/5 h-[36px] px-2.5 text-xs rounded-[10px] border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                          aria-label="Custom field label"
                        />
                        <input
                          type="text"
                          value={cf.value}
                          onChange={(e) => handleUpdateCustomField(idx, 'value', e.target.value)}
                          placeholder="Value"
                          disabled={isSaving}
                          className="flex-1 h-[36px] px-2.5 text-xs rounded-[10px] border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                          aria-label="Custom field value"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomField(idx)}
                          disabled={isSaving}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                          aria-label="Remove custom field row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. PUBLIC WEBSITE APPROVAL TOGGLE */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <label htmlFor="member-website-approval" className="text-[14px] font-semibold text-slate-900 block cursor-pointer select-none">
                      Approve for Public Website Member Directory
                    </label>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Check only if the member has provided explicit written consent to be listed on the public club website.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                    <input
                      id="member-website-approval"
                      type="checkbox"
                      checked={formData.isApprovedForWebsite}
                      onChange={(e) => handleFieldChange('isApprovedForWebsite', e.target.checked)}
                      disabled={isSaving}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-slate-900/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500 peer-disabled:opacity-50"></div>
                  </label>
                </div>

                <div className="flex items-start gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Privacy Guarantee:</strong> Only name, club role, business enterprise, classification, and photo are published. Personal phone numbers, emails, addresses, dates of birth, and family records are strictly suppressed.
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4 pt-3 border-t border-slate-100">
                  <div>
                    <label htmlFor="member-email-opt-out" className="text-xs font-semibold text-slate-900 block cursor-pointer">
                      Opt out of subscription reminder emails
                    </label>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      When enabled, automated due/overdue/expiry reminders are skipped. Payment receipts are still sent.
                    </p>
                  </div>
                  <input
                    id="member-email-opt-out"
                    type="checkbox"
                    checked={formData.emailOptOut}
                    onChange={(e) => handleFieldChange('emailOptOut', e.target.checked)}
                    disabled={isSaving}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 mt-0.5"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STICKY FOOTER */}
          <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
            <p className="text-[13px] text-slate-500">
              All fields saved locally until you {isEditMode ? 'save' : 'register'}.
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={handleAttemptClose}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                disabled={isSaving}
              >
                {isEditMode ? 'Save Changes' : 'Register Member'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Discard Changes Confirmation */}
      {showDiscardConfirm && (
        <Modal
          isOpen={showDiscardConfirm}
          onClose={() => setShowDiscardConfirm(false)}
          title="Discard Unsaved Changes?"
          size="sm"
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setShowDiscardConfirm(false)}
              >
                Keep Editing
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  setIsDirty(false);
                  onClose();
                }}
              >
                Discard Changes
              </Button>
            </>
          }
        >
          <div className="flex items-start gap-3 py-1">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              You have made modifications to this member record. If you leave without saving, your changes will be lost.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
};

export default MemberFormModal;
