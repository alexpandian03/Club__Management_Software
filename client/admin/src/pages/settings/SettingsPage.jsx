import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Bell,
  Play,
  Phone,
  MapPin,
  Calendar,
  Share2,
  Landmark,
  Save,
  AlertTriangle,
  Eye,
  EyeOff,
  CheckCircle2,
  Info,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import FormField from '../../components/common/FormField.jsx';
import ImageUpload from '../../components/common/ImageUpload.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApiQuery } from '../../hooks/useApi.js';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';

const MONTH_NAMES = [
  'January (Default)',
  'February',
  'March',
  'April (Indian Standard Fiscal)',
  'May',
  'June',
  'July (Rotary Standard Fiscal)',
  'August',
  'September',
  'October',
  'November',
  'December'
];

/**
 * Calculates current fiscal leadership year label based on month
 */
const calculateFiscalYearLabel = (startMonth = 1) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  if (startMonth === 1) {
    return String(currentYear);
  }

  if (currentMonth >= startMonth) {
    const nextYearShort = String(currentYear + 1).slice(-2);
    return `${currentYear}-${nextYearShort}`;
  } else {
    const currentYearShort = String(currentYear).slice(-2);
    return `${currentYear - 1}-${currentYearShort}`;
  }
};

export const SettingsPage = () => {
  const { user, hasPermission } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const canUpdate = hasPermission('settings:update');
  const canRunReminders = ['Super Admin', 'Accounts Manager'].includes(user?.role);

  // Active section tab
  const [activeSection, setActiveSection] = useState('identity');
  const [isRunningReminders, setIsRunningReminders] = useState(false);
  const [reminderRunResult, setReminderRunResult] = useState(null);

  const { data: emailStatusData, refetch: refetchEmailStatus } = useQuery({
    queryKey: ['settings-email'],
    queryFn: async () => {
      const res = await api.get('/settings/email');
      return res.data?.data;
    },
    enabled: canUpdate && activeSection === 'email'
  });

  const handleRunReminders = async (dryRun) => {
    setIsRunningReminders(true);
    try {
      const res = await api.post('/settings/reminders/run', { dryRun });
      const data = res.data?.data;
      setReminderRunResult(data);
      addToast({
        type: 'success',
        title: dryRun ? 'Dry Run Complete' : 'Reminders Run Complete',
        message: dryRun
          ? `Dry run: ${data?.counts?.total ?? 0} reminder(s) would be sent.`
          : `Queued ${data?.counts?.total ?? 0} reminder(s).`
      });
      if (!dryRun && canUpdate) {
        refetchEmailStatus();
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Reminder Run Failed',
        message: err.message || 'Unable to run reminders.'
      });
    } finally {
      setIsRunningReminders(false);
    }
  };

  // Form State
  const [formData, setFormData] = useState({
    clubName: '',
    logoUrl: '',
    charterNumber: '',
    email: '',
    phone: '',
    address: '',
    contactPerson: '',
    officeInfo: '',
    websiteUrl: '',
    googleMapsUrl: '',
    socialLinks: {
      facebook: '',
      instagram: '',
      linkedin: '',
      youtube: '',
      twitter: ''
    },
    fiscalYearStartMonth: 1,
    bankDetails: {
      accountName: '',
      accountNumber: '',
      bankName: '',
      ifscCode: '',
      branch: ''
    },
    emailReceiptsEnabled: true,
    enquiryNotificationEmailsText: '',
    reminderSettings: {
      dueSoonEnabled: true,
      dueSoonDays: 7,
      dueTodayEnabled: true,
      overdueEnabled: true,
      overdueDays: 7,
      endingSoonEnabled: true,
      endingSoonDays: 14
    }
  });

  const [initialData, setInitialData] = useState(null);
  const [isFiscalYearLocked, setIsFiscalYearLocked] = useState(false);
  const [isMasked, setIsMasked] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // Query Club Settings
  const {
    data: settingsData,
    isLoading,
    isError,
    error,
    refetch
  } = useApiQuery(
    ['club-settings'],
    async () => {
      const res = await api.get('/settings');
      return res.data?.data;
    },
    {
      staleTime: 60 * 1000
    }
  );

  // Synchronize fetched settings into state
  useEffect(() => {
    if (settingsData) {
      const synced = {
        clubName: settingsData.clubName || '',
        logoUrl: settingsData.logoUrl || '',
        charterNumber: settingsData.charterNumber || '',
        email: settingsData.email || '',
        phone: settingsData.phone || '',
        address: settingsData.address || '',
        contactPerson: settingsData.contactPerson || '',
        officeInfo: settingsData.officeInfo || '',
        websiteUrl: settingsData.websiteUrl || '',
        googleMapsUrl: settingsData.googleMapsUrl || '',
        socialLinks: {
          facebook: settingsData.socialLinks?.facebook || '',
          instagram: settingsData.socialLinks?.instagram || '',
          linkedin: settingsData.socialLinks?.linkedin || '',
          youtube: settingsData.socialLinks?.youtube || '',
          twitter: settingsData.socialLinks?.twitter || ''
        },
        fiscalYearStartMonth: settingsData.fiscalYearStartMonth || 1,
        bankDetails: {
          accountName: settingsData.bankDetails?.accountName || '',
          accountNumber: settingsData.bankDetails?.accountNumber || '',
          bankName: settingsData.bankDetails?.bankName || '',
          ifscCode: settingsData.bankDetails?.ifscCode || '',
          branch: settingsData.bankDetails?.branch || ''
        },
        emailReceiptsEnabled: settingsData.emailReceiptsEnabled !== false,
        enquiryNotificationEmailsText: Array.isArray(settingsData.enquiryNotificationEmails)
          ? settingsData.enquiryNotificationEmails.join(', ')
          : '',
        reminderSettings: {
          dueSoonEnabled: settingsData.reminderSettings?.dueSoonEnabled !== false,
          dueSoonDays: settingsData.reminderSettings?.dueSoonDays ?? 7,
          dueTodayEnabled: settingsData.reminderSettings?.dueTodayEnabled !== false,
          overdueEnabled: settingsData.reminderSettings?.overdueEnabled !== false,
          overdueDays: settingsData.reminderSettings?.overdueDays ?? 7,
          endingSoonEnabled: settingsData.reminderSettings?.endingSoonEnabled !== false,
          endingSoonDays: settingsData.reminderSettings?.endingSoonDays ?? 14
        }
      };
      setFormData(synced);
      setInitialData(synced);
      setErrors({});
    }
  }, [settingsData]);

  // Dirty State Detection
  const isDirty = useMemo(() => {
    if (!initialData) return false;
    return JSON.stringify(formData) !== JSON.stringify(initialData);
  }, [formData, initialData]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleNestedChange = (parent, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [field]: value
      }
    }));
    if (errors[`${parent}.${field}`]) {
      setErrors((prev) => ({ ...prev, [`${parent}.${field}`]: '' }));
    }
  };

  const validateSettings = () => {
    const errs = {};
    if (!formData.clubName.trim()) {
      errs.clubName = 'Club name is required';
    }
    if (!formData.email.trim()) {
      errs.email = 'Official contact email is required';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        errs.email = 'Invalid email address';
      }
    }
    if (!formData.address.trim()) {
      errs.address = 'Registered address is required';
    }

    return errs;
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!canUpdate) return;

    const validationErrs = validateSettings();
    if (Object.keys(validationErrs).length > 0) {
      setErrors(validationErrs);
      addToast({
        type: 'error',
        title: 'Validation Error',
        message: 'Please review and fix the highlighted fields before saving.'
      });
      return;
    }

    setErrors({});
    setIsSaving(true);

    const payload = {
      clubName: formData.clubName.trim(),
      logoUrl: formData.logoUrl || '',
      charterNumber: formData.charterNumber.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim(),
      address: formData.address.trim(),
      contactPerson: formData.contactPerson.trim(),
      officeInfo: formData.officeInfo.trim(),
      websiteUrl: formData.websiteUrl.trim(),
      googleMapsUrl: formData.googleMapsUrl.trim(),
      socialLinks: {
        facebook: formData.socialLinks.facebook.trim(),
        instagram: formData.socialLinks.instagram.trim(),
        linkedin: formData.socialLinks.linkedin.trim(),
        youtube: formData.socialLinks.youtube.trim(),
        twitter: formData.socialLinks.twitter.trim()
      },
      fiscalYearStartMonth: Number(formData.fiscalYearStartMonth),
      bankDetails: {
        accountName: formData.bankDetails.accountName.trim(),
        accountNumber: formData.bankDetails.accountNumber.trim(),
        bankName: formData.bankDetails.bankName.trim(),
        ifscCode: formData.bankDetails.ifscCode.trim(),
        branch: formData.bankDetails.branch.trim()
      },
      emailReceiptsEnabled: Boolean(formData.emailReceiptsEnabled),
      enquiryNotificationEmails: formData.enquiryNotificationEmailsText
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      reminderSettings: {
        dueSoonEnabled: Boolean(formData.reminderSettings.dueSoonEnabled),
        dueSoonDays: Number(formData.reminderSettings.dueSoonDays),
        dueTodayEnabled: Boolean(formData.reminderSettings.dueTodayEnabled),
        overdueEnabled: Boolean(formData.reminderSettings.overdueEnabled),
        overdueDays: Number(formData.reminderSettings.overdueDays),
        endingSoonEnabled: Boolean(formData.reminderSettings.endingSoonEnabled),
        endingSoonDays: Number(formData.reminderSettings.endingSoonDays)
      }
    };

    try {
      await api.put('/settings', payload);

      addToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Club configuration updated successfully.'
      });

      // Invalidate both settings queries so TopBar branding updates immediately
      queryClient.invalidateQueries({ queryKey: ['club-settings'] });
      queryClient.invalidateQueries({ queryKey: ['club-settings-header'] });
      setInitialData(formData);
    } catch (err) {
      if (err.code === 'FISCAL_YEAR_LOCKED' || err.status === 422) {
        setIsFiscalYearLocked(true);
        addToast({
          type: 'error',
          title: 'Fiscal Year Locked',
          message: 'Fiscal year start month cannot be changed once payments have been recorded.'
        });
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
          message: err.message || 'Unable to update club settings.'
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const leadershipYearLabel = calculateFiscalYearLabel(Number(formData.fiscalYearStartMonth));

  // Masked bank account display
  const maskedAccountNumber = useMemo(() => {
    const raw = formData.bankDetails?.accountNumber || '';
    if (!raw) return 'No account number configured';
    if (!isMasked) return raw;
    if (raw.length <= 4) return '••••';
    return '••••••••' + raw.slice(-4);
  }, [formData.bankDetails?.accountNumber, isMasked]);

  if (isLoading) {
    return <LoadingScreen message="Loading club configuration..." />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to Load Club Settings"
        message={error?.message || 'Failed to retrieve configuration from server.'}
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Club Settings"
        breadcrumbs={[
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Settings' }
        ]}
        actions={
          canUpdate ? (
            <Button
              variant="primary"
              icon={Save}
              onClick={handleSave}
              isLoading={isSaving}
              disabled={isSaving || !isDirty}
            >
              {isDirty ? 'Save Changes' : 'Saved'}
            </Button>
          ) : null
        }
      />

      {/* Read-Only Informational Banner */}
      {!canUpdate && (
        <div className="p-3.5 bg-slate-100 border border-slate-200 rounded-lg flex items-center gap-3 text-xs text-slate-700">
          <Info className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            <strong>View Only:</strong> You have permission to view club settings. Administrative modifications require the <code>settings:update</code> permission.
          </span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex border-b border-slate-200 bg-white px-2 overflow-x-auto rounded-t-lg">
        {[
          { id: 'identity', label: 'Club Identity', icon: Building2 },
          { id: 'contact', label: 'Contact & Office', icon: MapPin },
          { id: 'social', label: 'Social Media', icon: Share2 },
          { id: 'governance', label: 'Financial Year', icon: Calendar },
          ...(canUpdate
            ? [{ id: 'bank', label: 'Bank Details (Protected)', icon: Landmark }]
            : [])
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`flex items-center gap-2 py-3 px-4 text-xs font-medium border-b-2 transition-colors whitespace-nowrap -mb-px ${
                activeSection === tab.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Section Content */}
      <div className="bg-white border border-slate-200 rounded-b-xl p-6 shadow-none">
        {/* SECTION 1: CLUB IDENTITY */}
        {activeSection === 'identity' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Official Club Identity</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Branding assets and legal registration details displayed on public portals and receipts.
              </p>
            </div>

            <div className="space-y-4">
              <FormField label="Official Registered Club Name" required error={errors.clubName}>
                <Input
                  value={formData.clubName}
                  onChange={(e) => handleFieldChange('clubName', e.target.value)}
                  placeholder="e.g. Rotary Club of Bangalore Heritage"
                  maxLength={120}
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Charter / Registration Number" error={errors.charterNumber}>
                <Input
                  value={formData.charterNumber}
                  onChange={(e) => handleFieldChange('charterNumber', e.target.value)}
                  placeholder="e.g. CHARTER-98234-IN"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <div>
                <ImageUpload
                  label="Official Club Emblem / Crest"
                  value={formData.logoUrl}
                  onChange={(url) => handleFieldChange('logoUrl', url)}
                  folder="club"
                  helperText="Primary logo rendered on receipts, letterheads, and navigation bar. PNG, JPG, or WebP up to 5 MB."
                  disabled={!canUpdate || isSaving}
                />
              </div>
            </div>
          </div>
        )}



        {/* SECTION 2: CONTACT & OFFICE */}
        {activeSection === 'contact' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Contact & Physical Headquarters</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Publicly published coordination coordinates and official administrative channels.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Primary Contact Email" required error={errors.email}>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  placeholder="contact@ourclub.org"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Primary Contact Phone" error={errors.phone}>
                <Input
                  value={formData.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  placeholder="+91 80 2345 6789"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Administrative Contact Person" error={errors.contactPerson}>
                <Input
                  value={formData.contactPerson}
                  onChange={(e) => handleFieldChange('contactPerson', e.target.value)}
                  placeholder="e.g. Club Secretary"
                  maxLength={100}
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Official Website URL" error={errors.websiteUrl}>
                <Input
                  value={formData.websiteUrl}
                  onChange={(e) => handleFieldChange('websiteUrl', e.target.value)}
                  placeholder="https://ourclub.org"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField label="Postal / Office Address" required error={errors.address}>
                  <textarea
                    rows={2}
                    value={formData.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    placeholder="Physical street address, locality, city and postal pin..."
                    maxLength={300}
                    disabled={!canUpdate || isSaving}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-white"
                  />
                </FormField>
              </div>

              <div className="sm:col-span-2">
                <FormField label="Office Hours & Access Notes" error={errors.officeInfo}>
                  <Input
                    value={formData.officeInfo}
                    onChange={(e) => handleFieldChange('officeInfo', e.target.value)}
                    placeholder="e.g. Open Monday to Friday 10:00 AM - 5:00 PM"
                    maxLength={200}
                    disabled={!canUpdate || isSaving}
                  />
                </FormField>
              </div>

              <div className="sm:col-span-2">
                <FormField label="Google Maps Embed / Location URL" error={errors.googleMapsUrl}>
                  <Input
                    value={formData.googleMapsUrl}
                    onChange={(e) => handleFieldChange('googleMapsUrl', e.target.value)}
                    placeholder="https://maps.google.com/..."
                    disabled={!canUpdate || isSaving}
                  />
                </FormField>
              </div>
            </div>
          </div>
        )}



        {/* SECTION 3: SOCIAL MEDIA */}
        {activeSection === 'social' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Social Media & Public Outreach</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Social profile handles and channels rendered in the public website footer.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Facebook URL">
                <Input
                  value={formData.socialLinks.facebook}
                  onChange={(e) => handleNestedChange('socialLinks', 'facebook', e.target.value)}
                  placeholder="https://facebook.com/ourclub"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Instagram URL">
                <Input
                  value={formData.socialLinks.instagram}
                  onChange={(e) => handleNestedChange('socialLinks', 'instagram', e.target.value)}
                  placeholder="https://instagram.com/ourclub"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="LinkedIn URL">
                <Input
                  value={formData.socialLinks.linkedin}
                  onChange={(e) => handleNestedChange('socialLinks', 'linkedin', e.target.value)}
                  placeholder="https://linkedin.com/company/ourclub"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="YouTube URL">
                <Input
                  value={formData.socialLinks.youtube}
                  onChange={(e) => handleNestedChange('socialLinks', 'youtube', e.target.value)}
                  placeholder="https://youtube.com/@ourclub"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>

              <FormField label="Twitter / X URL">
                <Input
                  value={formData.socialLinks.twitter}
                  onChange={(e) => handleNestedChange('socialLinks', 'twitter', e.target.value)}
                  placeholder="https://x.com/ourclub"
                  disabled={!canUpdate || isSaving}
                />
              </FormField>
            </div>
          </div>
        )}

        {/* SECTION 4: FINANCIAL YEAR & GOVERNANCE */}
        {activeSection === 'governance' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Fiscal Governance & Leadership Cycle</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Configures sequential receipt number prefixes and annual accounting cycles.
              </p>
            </div>

            {/* Leadership Year Banner */}
            <div className="p-4 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                  Derived Leadership Cycle
                </span>
                <p className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                  FY {leadershipYearLabel}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Receipt numbering template: <code className="bg-white px-1.5 py-0.5 rounded border border-slate-300 text-slate-900 font-mono">REC-{leadershipYearLabel}-00001</code>
                </p>
              </div>
              <Calendar className="w-8 h-8 text-slate-600 opacity-60" />
            </div>

            <div className="space-y-4">
              <FormField
                label="Fiscal Year Start Month"
                required
                error={errors.fiscalYearStartMonth}
              >
                <select
                  value={formData.fiscalYearStartMonth}
                  onChange={(e) => handleFieldChange('fiscalYearStartMonth', Number(e.target.value))}
                  disabled={!canUpdate || isSaving || isFiscalYearLocked}
                  className={`w-full h-9 px-3 text-xs rounded-lg border transition-colors ${
                    isFiscalYearLocked
                      ? 'bg-slate-100 border-slate-300 text-slate-600 cursor-not-allowed'
                      : 'bg-white border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900'
                  }`}
                  aria-label="Fiscal Year Start Month"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {idx + 1} — {name}
                    </option>
                  ))}
                </select>
              </FormField>

              {/* Invariant Warning */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <p className="font-semibold text-amber-900">Accounting Invariant: Fiscal Year Lock</p>
                  <p className="text-amber-700 mt-0.5">
                    Once the first payment or dues commitment has been recorded in the database, the fiscal year start month is permanently locked to prevent corruption of audit trails and sequential receipt sequences.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}



        {/* SECTION 5: BANK DETAILS (SENSITIVE) */}
        {activeSection === 'bank' && canUpdate && (
          <div className="space-y-6 max-w-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-slate-900" />
                  Official Club Bank Details (Sensitive)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Restricted to executive administrators. Displayed on dues invoices and receipts.
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={isMasked ? Eye : EyeOff}
                onClick={() => setIsMasked(!isMasked)}
              >
                {isMasked ? 'Reveal Account' : 'Mask Account'}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Beneficiary Account Name" error={errors['bankDetails.accountName']}>
                <Input
                  value={formData.bankDetails.accountName}
                  onChange={(e) => handleNestedChange('bankDetails', 'accountName', e.target.value)}
                  placeholder="e.g. Rotary Club Heritage Trust"
                  disabled={isSaving}
                />
              </FormField>

              <FormField label="Bank Account Number" error={errors['bankDetails.accountNumber']}>
                <div className="relative">
                  <Input
                    type={isMasked ? 'password' : 'text'}
                    value={formData.bankDetails.accountNumber}
                    onChange={(e) => handleNestedChange('bankDetails', 'accountNumber', e.target.value)}
                    placeholder="Account Number"
                    disabled={isSaving}
                    className="font-mono"
                  />
                </div>
              </FormField>

              <FormField label="Bank Name" error={errors['bankDetails.bankName']}>
                <Input
                  value={formData.bankDetails.bankName}
                  onChange={(e) => handleNestedChange('bankDetails', 'bankName', e.target.value)}
                  placeholder="e.g. State Bank of India"
                  disabled={isSaving}
                />
              </FormField>

              <FormField label="IFSC Code" error={errors['bankDetails.ifscCode']}>
                <Input
                  value={formData.bankDetails.ifscCode}
                  onChange={(e) => handleNestedChange('bankDetails', 'ifscCode', e.target.value.toUpperCase())}
                  placeholder="e.g. SBIN0001234"
                  maxLength={11}
                  disabled={isSaving}
                  className="font-mono uppercase"
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField label="Branch Name & Location" error={errors['bankDetails.branch']}>
                  <Input
                    value={formData.bankDetails.branch}
                    onChange={(e) => handleNestedChange('bankDetails', 'branch', e.target.value)}
                    placeholder="e.g. Indiranagar 100ft Road Branch, Bangalore"
                    disabled={isSaving}
                  />
                </FormField>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 6: EMAIL & REMINDER NOTIFICATIONS */}
        {activeSection === 'email' && (canUpdate || canRunReminders) && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Email Receipts, Enquiry Alerts & Reminders</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure transactional receipt emails, enquiry alert recipients, automated due/expiry reminders, and manual reminder runs.
              </p>
            </div>

            {canUpdate && (
              <div className="space-y-5">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                  <div>
                    <label htmlFor="email-receipts-toggle" className="text-xs font-semibold text-slate-900 block cursor-pointer">
                      Email receipts to members
                    </label>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Automatically queue a receipt email after each subscription payment commits.
                    </p>
                  </div>
                  <input
                    id="email-receipts-toggle"
                    type="checkbox"
                    checked={formData.emailReceiptsEnabled}
                    onChange={(e) => handleFieldChange('emailReceiptsEnabled', e.target.checked)}
                    disabled={isSaving}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                </div>

                <FormField
                  label="Enquiry Alert Recipients (up to 5 emails, comma-separated)"
                  error={errors.enquiryNotificationEmails}
                >
                  <Input
                    value={formData.enquiryNotificationEmailsText}
                    onChange={(e) => handleFieldChange('enquiryNotificationEmailsText', e.target.value)}
                    placeholder="secretary@ourclub.org, president@ourclub.org"
                    disabled={isSaving}
                  />
                </FormField>

                <div className="p-4 border border-slate-200 rounded-xl space-y-4">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-slate-700" />
                    <span className="text-xs font-semibold text-slate-900">Automated Reminder Schedule (09:00 Asia/Kolkata)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={formData.reminderSettings.dueSoonEnabled}
                          onChange={(e) => handleNestedChange('reminderSettings', 'dueSoonEnabled', e.target.checked)}
                          disabled={isSaving}
                        />
                        Due Soon (days before)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={formData.reminderSettings.dueSoonDays}
                        onChange={(e) => handleNestedChange('reminderSettings', 'dueSoonDays', Number(e.target.value))}
                        disabled={isSaving}
                        className="w-16 h-8 px-2 border border-slate-300 rounded text-right"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={formData.reminderSettings.dueTodayEnabled}
                          onChange={(e) => handleNestedChange('reminderSettings', 'dueTodayEnabled', e.target.checked)}
                          disabled={isSaving}
                        />
                        Due Today
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={formData.reminderSettings.overdueEnabled}
                          onChange={(e) => handleNestedChange('reminderSettings', 'overdueEnabled', e.target.checked)}
                          disabled={isSaving}
                        />
                        Overdue (days after)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={formData.reminderSettings.overdueDays}
                        onChange={(e) => handleNestedChange('reminderSettings', 'overdueDays', Number(e.target.value))}
                        disabled={isSaving}
                        className="w-16 h-8 px-2 border border-slate-300 rounded text-right"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg">
                      <label className="flex items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={formData.reminderSettings.endingSoonEnabled}
                          onChange={(e) => handleNestedChange('reminderSettings', 'endingSoonEnabled', e.target.checked)}
                          disabled={isSaving}
                        />
                        Ending Soon (days before)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={formData.reminderSettings.endingSoonDays}
                        onChange={(e) => handleNestedChange('reminderSettings', 'endingSoonDays', Number(e.target.value))}
                        disabled={isSaving}
                        className="w-16 h-8 px-2 border border-slate-300 rounded text-right"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {canRunReminders && (
              <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900">Run Reminders Manually</h4>
                    <p className="text-[11px] text-slate-500">
                      Preview eligible reminders with Dry Run or trigger today&apos;s reminder batch with deduplication.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => handleRunReminders(true)}
                      isLoading={isRunningReminders}
                      disabled={isRunningReminders}
                    >
                      Dry Run
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      icon={Play}
                      onClick={() => handleRunReminders(false)}
                      isLoading={isRunningReminders}
                      disabled={isRunningReminders}
                    >
                      Run reminders now
                    </Button>
                  </div>
                </div>

                {reminderRunResult && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5" data-testid="reminder-run-result">
                    <div className="font-semibold text-slate-900">
                      {reminderRunResult.dryRun ? 'Dry Run Preview' : 'Executed Run'} ({reminderRunResult.dateKey}) — Total: {reminderRunResult.counts?.total ?? 0}
                    </div>
                    <div className="text-slate-600">
                      Due Soon: {reminderRunResult.counts?.DUE_SOON ?? 0} • Due Today: {reminderRunResult.counts?.DUE_TODAY ?? 0} • Overdue: {reminderRunResult.counts?.OVERDUE ?? 0} • Ending Soon: {reminderRunResult.counts?.ENDING_SOON ?? 0}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Skipped — Paid: {reminderRunResult.skipped?.fullyPaid ?? 0}, Inactive/Deactivated: {reminderRunResult.skipped?.deactivatedOrInactive ?? 0}, No Email: {reminderRunResult.skipped?.noEmail ?? 0}, Opted Out: {reminderRunResult.skipped?.optedOut ?? 0}, Duplicate: {reminderRunResult.skipped?.duplicate ?? 0}
                    </div>
                  </div>
                )}
              </div>
            )}

            {canUpdate && emailStatusData?.byType && (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  EmailLog Counts by Type & Status (90-day retention)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2 px-3 text-left">Type</th>
                        <th className="py-2 px-3 text-right">Sent</th>
                        <th className="py-2 px-3 text-right">Queued</th>
                        <th className="py-2 px-3 text-right">Failed</th>
                        <th className="py-2 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.entries(emailStatusData.byType).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                            No email logs recorded yet.
                          </td>
                        </tr>
                      ) : (
                        Object.entries(emailStatusData.byType).map(([type, counts]) => (
                          <tr key={type}>
                            <td className="py-2 px-3 font-mono text-slate-900">{type}</td>
                            <td className="py-2 px-3 text-right tabular-nums text-emerald-700">{counts.sent}</td>
                            <td className="py-2 px-3 text-right tabular-nums text-amber-700">{counts.queued}</td>
                            <td className="py-2 px-3 text-right tabular-nums text-red-600">{counts.failed}</td>
                            <td className="py-2 px-3 text-right tabular-nums font-semibold text-slate-900">{counts.total}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Global Save Button at bottom of each section */}
        {canUpdate && (
          <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (initialData) setFormData(initialData);
              }}
              disabled={!isDirty || isSaving}
            >
              Reset to Saved
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={Save}
              onClick={handleSave}
              isLoading={isSaving}
              disabled={!isDirty || isSaving}
            >
              Save Configuration
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
