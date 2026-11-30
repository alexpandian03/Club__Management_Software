import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Briefcase,
  Award,
  Globe,
  Clock,
  AlertTriangle,
  RotateCcw,
  Edit2,
  Users,
  CheckCircle2,
  Percent,
  FileText,
  CreditCard
} from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Button from '../../components/common/Button.jsx';
import { formatDate, formatCurrency } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApiQuery } from '../../hooks/useApi.js';
import api from '../../services/api.js';

/**
 * 480px Slide-out Drawer for Member Profile per DESIGN.md Section 4.2
 */
export const MemberDetailDrawer = ({
  isOpen,
  onClose,
  member,
  onEdit,
  onDeactivate,
  onReactivate
}) => {
  const { hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState('personal');

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Fetch Attendance Summary using GET /api/v1/members/:id/attendance-summary
  const {
    data: attendanceData,
    isLoading: isAttendanceLoading,
    isError: isAttendanceError
  } = useApiQuery(
    ['member-attendance', member?._id],
    async () => {
      if (!member?._id) return null;
      const res = await api.get(`/members/${member._id}/attendance-summary`);
      return res.data?.data;
    },
    {
      enabled: isOpen && Boolean(member?._id) && activeTab === 'attendance',
      staleTime: 60 * 1000
    }
  );

  // Fetch Member Subscriptions & Dues History
  const {
    data: subscriptionsData,
    isLoading: isSubscriptionsLoading,
    isError: isSubscriptionsError
  } = useApiQuery(
    ['member-subscriptions', member?._id],
    async () => {
      if (!member?._id) return [];
      const res = await api.get('/subscriptions', { params: { memberId: member._id, limit: 50 } });
      return res.data?.data || [];
    },
    {
      enabled: isOpen && Boolean(member?._id) && activeTab === 'subscriptions',
      staleTime: 60 * 1000
    }
  );

  if (!isOpen || !member) return null;

  const canManage = hasPermission('members:manage');
  const isDeactivated = member.status === 'Deactivated';

  // Format full display name with optional title
  const fullName = [member.title, member.firstName, member.lastName]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md md:max-w-lg bg-white shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-5 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {member.profilePhotoUrl ? (
                  <img
                    src={member.profilePhotoUrl}
                    alt=""
                    className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center font-bold text-lg shrink-0">
                    {member.firstName?.[0]}
                    {member.lastName?.[0]}
                  </div>
                )}

                <div className="min-w-0">
                  <h2
                    id="member-drawer-title"
                    className="text-base font-bold text-slate-900 truncate"
                  >
                    {fullName}
                  </h2>
                  <p className="text-xs text-slate-600 truncate mt-0.5">
                    {member.clubRole || 'General Member'} • {member.membershipType || 'Regular'}
                  </p>

                  <div className="flex items-center gap-2 mt-2">
                    <StatusBadge status={member.status} />

                    {isDeactivated ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                        Hidden from Website
                      </span>
                    ) : member.isApprovedForWebsite ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Website Directory
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                        Internal Only
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60 transition-colors"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Deactivation Banner */}
            {isDeactivated && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-red-900">Member is Deactivated</p>
                    {member.deactivatedAt && (
                      <p className="text-red-700 mt-0.5">
                        Deactivated on {formatDate(member.deactivatedAt)}
                      </p>
                    )}
                    {member.deactivationReason && (
                      <p className="text-red-800 mt-1 italic">
                        &ldquo;{member.deactivationReason}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Reactivation Notice (if member was previously deactivated then reactivated) */}
            {!isDeactivated && member.reactivatedAt && (
              <div className="mt-3 p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-800 flex items-center gap-2">
                <RotateCcw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>
                  Reactivated on {formatDate(member.reactivatedAt)}. Past reason: &ldquo;
                  {member.deactivationReason || 'N/A'}&rdquo;
                </span>
              </div>
            )}

            {/* Actions Strip */}
            {canManage && (
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-200">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Edit2}
                  onClick={() => onEdit?.(member)}
                >
                  Edit Profile
                </Button>

                {isDeactivated ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={RotateCcw}
                    className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                    onClick={() => onReactivate?.(member)}
                  >
                    Reactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={AlertTriangle}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700 ml-auto"
                    onClick={() => onDeactivate?.(member)}
                  >
                    Deactivate member
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-200 bg-white px-5">
            {[
              { id: 'personal', label: 'Personal' },
              { id: 'professional', label: 'Professional' },
              { id: 'attendance', label: 'Attendance' },
              { id: 'subscriptions', label: 'Subscriptions' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors -mb-px ${
                  activeTab === tab.id
                    ? 'border-slate-900 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Contents */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* 1. PERSONAL TAB */}
            {activeTab === 'personal' && (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Contact Coordinates
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Primary Phone</span>
                      <span className="font-semibold text-slate-800 font-mono flex items-center gap-1.5 mt-0.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {member.phone || '-'}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Email Address</span>
                      <span className="text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {member.email || 'None provided'}
                      </span>
                    </div>

                    <div className="sm:col-span-2">
                      <span className="block text-[11px] text-slate-500 font-medium">Residential / Postal Address</span>
                      <span className="text-slate-800 flex items-start gap-1.5 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        {member.address || 'No address recorded'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Personal Details (Private)
                  </h3>

                  <div className="text-xs">
                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Date of Birth</span>
                      <span className="text-slate-800 flex items-center gap-1.5 mt-0.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {member.dateOfBirth ? formatDate(member.dateOfBirth) : 'Not recorded'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. PROFESSIONAL TAB */}
            {activeTab === 'professional' && (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Vocation & Enterprise
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Business / Organization</span>
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                        {member.businessName || 'Not specified'}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Industry Classification</span>
                      <span className="text-slate-800 mt-0.5 block">
                        {member.businessClassification || 'Not specified'}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Induction / Joining Date</span>
                      <span className="text-slate-800 flex items-center gap-1.5 mt-0.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {member.joiningDate ? formatDate(member.joiningDate) : 'Not specified'}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 font-medium">Honorific Title</span>
                      <span className="text-slate-800 mt-0.5 block">
                        {member.title || 'None'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Custom Fields */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Custom Metadata
                  </h3>

                  {member.customFields && member.customFields.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {member.customFields.map((cf, idx) => (
                        <div
                          key={cf.key || idx}
                          className="p-2 bg-white border border-slate-200 rounded"
                        >
                          <span className="block text-[10px] uppercase font-semibold text-slate-500">
                            {cf.label || cf.key}
                          </span>
                          <span className="text-slate-800 font-medium mt-0.5 block">
                            {cf.value || '-'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No custom metadata attributes recorded.</p>
                  )}
                </div>
              </div>
            )}

            {/* 3. ATTENDANCE TAB */}
            {activeTab === 'attendance' && (
              <div className="space-y-4">
                {isAttendanceLoading ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    <Clock className="w-6 h-6 text-slate-400 animate-spin mx-auto mb-2" />
                    Loading meeting attendance metrics...
                  </div>
                ) : isAttendanceError ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    Unable to fetch attendance summary. Please try again.
                  </div>
                ) : attendanceData && attendanceData.meetingsCounted > 0 ? (
                  <div className="space-y-4">
                    {/* Percentage Banner */}
                    <div className="p-4 bg-slate-900 text-white rounded-lg flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-300">Overall Attendance</p>
                        <p className="text-2xl font-bold font-mono text-white mt-0.5">
                          {attendanceData.percentage}%
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-white">
                        <Percent className="w-6 h-6" />
                      </div>
                    </div>

                    {/* Breakdown Metrics */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <span className="text-[11px] text-slate-500">Meetings Counted</span>
                        <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
                          {attendanceData.meetingsCounted}
                        </p>
                      </div>

                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                        <span className="text-[11px] text-emerald-700 font-medium">Present</span>
                        <p className="text-base font-bold font-mono text-emerald-800 mt-0.5">
                          {attendanceData.present}
                        </p>
                      </div>

                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <span className="text-[11px] text-amber-700 font-medium">Excused</span>
                        <p className="text-base font-bold font-mono text-amber-800 mt-0.5">
                          {attendanceData.excused}
                        </p>
                      </div>

                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <span className="text-[11px] text-red-700 font-medium">Absent</span>
                        <p className="text-base font-bold font-mono text-red-800 mt-0.5">
                          {attendanceData.absent}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 italic bg-slate-50 border border-slate-200 rounded-lg">
                    No meetings recorded yet.
                  </div>
                )}
              </div>
            )}

            {/* 4. SUBSCRIPTIONS TAB */}
            {activeTab === 'subscriptions' && (
              <div className="space-y-4">
                {isSubscriptionsLoading ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    <Clock className="w-6 h-6 text-slate-400 animate-spin mx-auto mb-2" />
                    Loading subscription history...
                  </div>
                ) : isSubscriptionsError ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    Unable to fetch subscription records. Please try again.
                  </div>
                ) : subscriptionsData && subscriptionsData.length > 0 ? (
                  <div className="space-y-3">
                    {subscriptionsData.map((sub) => (
                      <div
                        key={sub._id}
                        className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">
                              {sub.title}
                            </h4>
                            <span className="text-[11px] text-slate-500 font-mono">
                              Fiscal Year: {sub.fiscalYear}
                            </span>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <StatusBadge status={sub.status} />
                            {sub.isOverdue && (
                              <span className="text-[10px] font-bold text-red-600">
                                Overdue
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 uppercase block">Payable</span>
                            <span className="font-semibold text-slate-900 font-mono">
                              {formatCurrency(sub.amountPayable)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 uppercase block">Paid</span>
                            <span className="font-semibold text-emerald-700 font-mono">
                              {formatCurrency(sub.amountPaid)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 uppercase block">Balance</span>
                            <span className="font-semibold text-slate-900 font-mono">
                              {formatCurrency(sub.balance)}
                            </span>
                          </div>
                        </div>

                        {sub.dueDate && (
                          <div className="text-[11px] text-slate-500 pt-1">
                            Due by: <strong className="text-slate-700">{formatDate(sub.dueDate)}</strong>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-lg text-center">
                    <CreditCard className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <h4 className="text-xs font-bold text-slate-800">
                      No Active Subscriptions
                    </h4>
                    <p className="text-[11px] text-slate-500 max-w-xs mx-auto mt-1">
                      No subscription plans or dues commitments have been assigned to this member yet.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemberDetailDrawer;
