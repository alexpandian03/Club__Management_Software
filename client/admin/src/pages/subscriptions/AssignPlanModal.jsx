import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import FormField from '../../components/common/FormField.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Search, CheckCircle2, AlertCircle, Users } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';

export const AssignPlanModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useToast();

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState(new Set());
  const [memberSearch, setMemberSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  // Result summary after batch assign
  const [batchResult, setBatchResult] = useState(null);

  // 1. Fetch active subscription plans
  const {
    data: plansData,
    isLoading: isPlansLoading,
    isError: isPlansError
  } = useQuery({
    queryKey: ['active-subscription-plans'],
    queryFn: async () => {
      const res = await api.get('/subscription-plans', { params: { isActive: 'true', limit: 100 } });
      return Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
    },
    enabled: isOpen
  });

  const activePlans = plansData || [];

  // 2. Fetch active members
  const {
    data: membersData,
    isLoading: isMembersLoading,
    isError: isMembersError,
    error: membersError
  } = useQuery({
    queryKey: ['active-members-for-assignment'],
    queryFn: async () => {
      const res = await api.get('/members', { params: { status: 'Active', limit: 100 } });
      return Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
    },
    enabled: isOpen
  });

  const activeMembers = membersData || [];

  // Filter members by search input
  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return activeMembers;
    const q = memberSearch.toLowerCase().trim();
    return activeMembers.filter((m) => {
      const fullName = `${m.firstName || ''} ${m.lastName || ''}`.toLowerCase();
      const phone = (m.phone || '').toLowerCase();
      return fullName.includes(q) || phone.includes(q);
    });
  }, [activeMembers, memberSearch]);

  const handleToggleMember = (id) => {
    setSelectedMemberIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedMemberIds.size === filteredMembers.length && filteredMembers.length > 0) {
      setSelectedMemberIds(new Set());
    } else {
      setSelectedMemberIds(new Set(filteredMembers.map((m) => m._id)));
    }
  };

  const handleAssign = async () => {
    if (!selectedPlanId) {
      setServerError('Please select a subscription plan');
      return;
    }
    if (selectedMemberIds.size === 0) {
      setServerError('Please select at least one active member');
      return;
    }

    setIsSubmitting(true);
    setServerError('');

    try {
      const payload = {
        planId: selectedPlanId,
        memberIds: Array.from(selectedMemberIds)
      };
      if (dueDate) {
        payload.dueDate = dueDate;
      }

      const res = await api.post('/subscriptions', payload);
      const { created = [], skipped = [] } = res.data?.data || {};

      if (skipped.length > 0) {
        // Show batch result summary
        setBatchResult({ created, skipped });
        showToast(`Assigned ${created.length} subscriptions with ${skipped.length} skipped`, 'warning');
      } else {
        showToast(`Assigned plan to ${created.length} members successfully`, 'success');
        onSuccess?.();
        handleClose();
      }
    } catch (err) {
      setServerError(err.message || 'Failed to assign subscriptions');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedPlanId('');
    setDueDate('');
    setSelectedMemberIds(new Set());
    setMemberSearch('');
    setBatchResult(null);
    setServerError('');
    onClose();
  };

  // If showing summary results after batch assign
  if (batchResult) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={() => {
          onSuccess?.();
          handleClose();
        }}
        title="Assignment Summary"
        size="md"
        footer={
          <Button
            variant="primary"
            onClick={() => {
              onSuccess?.();
              handleClose();
            }}
          >
            Done
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold">Successfully Created</p>
              <p className="text-emerald-700">
                {batchResult.created.length} member subscriptions were successfully generated.
              </p>
            </div>
          </div>

          {batchResult.skipped.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Skipped Members ({batchResult.skipped.length})</span>
              </div>
              <div className="max-h-56 overflow-y-auto border border-amber-200 rounded-lg divide-y divide-amber-100 bg-amber-50/50">
                {batchResult.skipped.map((item, idx) => (
                  <div key={item.memberId || idx} className="p-2.5 text-xs flex justify-between gap-3">
                    <span className="font-medium text-slate-800">
                      {item.name || item.memberId}
                    </span>
                    <span className="text-amber-800 text-right">{item.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Assign Subscription Plan"
      subtitle="Select a fee plan, optional due date, and the active members to enroll."
      size="custom"
      maxWidth="1120px"
      bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
        {/* Independently Scrollable Two-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
          {/* LEFT COLUMN (62%): Member Selection */}
          <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-[14px] bg-white">
            {serverError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-[10px] text-xs text-red-700 font-medium">
                {serverError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-600" />
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Select Active Members ({selectedMemberIds.size} selected)
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSelectAll}
                className="text-slate-900 font-medium text-xs py-1"
              >
                {selectedMemberIds.size === filteredMembers.length && filteredMembers.length > 0
                  ? 'Deselect All'
                  : 'Select All Filtered'}
              </Button>
            </div>

            <div className="relative">
              <Input
                icon={Search}
                placeholder="Filter members by name or phone..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
            </div>

            <div className="border border-slate-200 rounded-[10px] divide-y divide-slate-100 bg-white">
              {isMembersLoading ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading active members...</div>
              ) : isMembersError ? (
                <div className="p-6 text-center text-xs text-red-500">
                  Failed to load active members: {membersError?.message || 'Server error'}
                </div>
              ) : filteredMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No active members match your search.</div>
              ) : (
                filteredMembers.map((m) => {
                  const isSelected = selectedMemberIds.has(m._id);
                  return (
                    <label
                      key={m._id}
                      className="flex items-center gap-3 px-4 py-2.5 text-[14px] hover:bg-slate-50 cursor-pointer select-none transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleMember(m._id)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 h-4 w-4 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium text-slate-900 truncate block">
                          {m.firstName} {m.lastName}
                        </span>
                        <span className="text-xs text-slate-500 truncate block">
                          {m.phone} {m.clubRole ? `• ${m.clubRole}` : ''}
                        </span>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT COLUMN (38%, Light Grey Panel): Plan & Due Date */}
          <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-4">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                PLAN CONFIGURATION
              </h4>

              <div>
                <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Select Subscription Plan <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full h-[40px] px-3.5 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
                >
                  <option value="">
                    {isPlansLoading
                      ? 'Loading plans...'
                      : isPlansError
                      ? 'Failed to load plans'
                      : 'Choose a plan...'}
                  </option>
                  {activePlans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title} ({p.fiscalYear}) - {formatCurrency(p.amountPayable)}
                    </option>
                  ))}
                </select>
                {!isPlansLoading && !isPlansError && activePlans.length === 0 && (
                  <p className="mt-1.5 text-xs text-amber-700">
                    No plans yet.{' '}
                    <Link
                      to="/admin/subscriptions/plans"
                      className="font-medium underline hover:text-amber-900"
                      onClick={onClose}
                    >
                      Create a plan first.
                    </Link>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                  Payment Due Date (Optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full h-[40px] px-3.5 text-[14px] bg-white border border-slate-300 rounded-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                ASSIGNMENT SUMMARY
              </h4>
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-600">Selected Members</span>
                <span className="font-semibold text-slate-900 tabular-nums">{selectedMemberIds.size}</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                Members who already have an active subscription for the selected plan will be skipped automatically without duplication.
              </p>
            </div>
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[13px] text-slate-500">
            {selectedMemberIds.size} member{selectedMemberIds.size === 1 ? '' : 's'} selected for enrollment.
          </p>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleAssign}
              isLoading={isSubmitting}
              disabled={isSubmitting || !selectedPlanId || selectedMemberIds.size === 0}
            >
              Assign Plan ({selectedMemberIds.size})
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AssignPlanModal;
