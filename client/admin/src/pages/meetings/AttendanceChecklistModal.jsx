import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  Search,
  CheckCheck,
  AlertCircle,
  MessageSquare
} from 'lucide-react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';

export const AttendanceChecklistModal = ({
  isOpen,
  onClose,
  meetingId,
  meetingTitle,
  onSuccess
}) => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManageAttendance = hasPermission('meetings:manage');

  const [search, setSearch] = useState('');
  const [attendanceState, setAttendanceState] = useState({});
  const [notesState, setNotesState] = useState({});
  const [activeNoteMemberId, setActiveNoteMemberId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  // 1. Fetch meeting details (including existing attendance)
  const {
    data: meeting,
    isLoading: isLoadingMeeting,
    refetch: refetchMeeting
  } = useQuery({
    queryKey: ['meeting-attendance-detail', meetingId],
    queryFn: async () => {
      const res = await api.get(`/meetings/${meetingId}`);
      return res.data?.data;
    },
    enabled: isOpen && Boolean(meetingId)
  });

  // 2. Fetch active members roster
  const {
    data: activeMembers = [],
    isLoading: isLoadingMembers
  } = useQuery({
    queryKey: ['active-members-attendance'],
    queryFn: async () => {
      const res = await api.get('/members', {
        params: { status: 'Active', limit: 100 }
      });
      return res.data?.data || [];
    },
    enabled: isOpen
  });

  // 3. Initialize attendance state from meeting records
  useEffect(() => {
    if (meeting) {
      const initialAttendance = {};
      const initialNotes = {};

      if (Array.isArray(meeting.attendance)) {
        meeting.attendance.forEach((record) => {
          const id = record.memberId?._id || record.memberId;
          if (id) {
            initialAttendance[String(id)] = record.status;
            initialNotes[String(id)] = record.notes || '';
          }
        });
      }

      setAttendanceState(initialAttendance);
      setNotesState(initialNotes);
      setApiError('');
    }
  }, [meeting, isOpen]);

  // Combined member list: Active members + Any deactivated members already in meeting attendance
  const memberList = useMemo(() => {
    const activeMap = new Map();
    activeMembers.forEach((m) => activeMap.set(String(m._id), { ...m, isDeactivated: false }));

    // Check if any existing attendance record belongs to a deactivated member
    if (meeting?.attendance && Array.isArray(meeting.attendance)) {
      meeting.attendance.forEach((rec) => {
        const mObj = rec.memberId;
        const id = String(mObj?._id || mObj);
        if (!activeMap.has(id) && mObj && typeof mObj === 'object') {
          activeMap.set(id, {
            _id: id,
            firstName: mObj.firstName || 'Deactivated',
            lastName: mObj.lastName || 'Member',
            clubRole: mObj.clubRole || '',
            status: mObj.status || 'Deactivated',
            isDeactivated: true
          });
        }
      });
    }

    return Array.from(activeMap.values());
  }, [activeMembers, meeting]);

  // Filtered members by search input
  const filteredMembers = useMemo(() => {
    if (!search.trim()) return memberList;
    const query = search.toLowerCase().trim();
    return memberList.filter((m) => {
      const name = `${m.firstName || ''} ${m.lastName || ''}`.toLowerCase();
      const role = (m.clubRole || '').toLowerCase();
      return name.includes(query) || role.includes(query);
    });
  }, [memberList, search]);

  // Counts Summary
  const counts = useMemo(() => {
    let present = 0;
    let excused = 0;
    let absent = 0;
    let unmarked = 0;

    memberList.forEach((m) => {
      const status = attendanceState[String(m._id)];
      if (status === 'Present') present += 1;
      else if (status === 'Excused') excused += 1;
      else if (status === 'Absent') absent += 1;
      else unmarked += 1;
    });

    return {
      total: memberList.length,
      present,
      excused,
      absent,
      unmarked
    };
  }, [memberList, attendanceState]);

  const handleStatusChange = (memberId, status) => {
    if (!canManageAttendance) return;
    setAttendanceState((prev) => ({
      ...prev,
      [memberId]: prev[memberId] === status ? '' : status
    }));
  };

  const handleMarkAllPresent = () => {
    if (!canManageAttendance) return;
    const updated = { ...attendanceState };
    memberList.forEach((m) => {
      if (!m.isDeactivated) {
        updated[String(m._id)] = 'Present';
      }
    });
    setAttendanceState(updated);
  };

  const handleSubmit = async () => {
    if (!canManageAttendance) return;
    setApiError('');

    // Prepare atomic attendance payload
    // Only submit members with a designated status
    const attendancePayload = [];
    memberList.forEach((m) => {
      const id = String(m._id);
      const status = attendanceState[id];
      if (status) {
        attendancePayload.push({
          memberId: id,
          status,
          notes: notesState[id]?.trim() || ''
        });
      }
    });

    if (attendancePayload.length === 0) {
      setApiError('Please mark attendance for at least one member.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/meetings/${meetingId}/attendance`, {
        attendance: attendancePayload
      });
      toast?.showSuccess?.('Attendance checklist submitted successfully.');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.code === 'DUPLICATE_ATTENDANCE_MEMBER') {
        setApiError('Duplicate member detected in attendance payload.');
      } else if (err.code === 'MEMBER_DEACTIVATED') {
        setApiError('One or more selected members are deactivated.');
      } else {
        setApiError(err.message || 'Failed to submit attendance checklist.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLoading = isLoadingMeeting || isLoadingMembers;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Attendance Checklist — ${meetingTitle || meeting?.title || 'Meeting'}`}
      size="2xl"
    >
      <div className="space-y-4">
        {apiError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        {/* Live Metrics Summary Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800">
                <Users className="w-3.5 h-3.5 text-slate-500" /> Total: {counts.total}
              </span>
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Present: {counts.present}
              </span>
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                <Clock className="w-3.5 h-3.5 text-amber-600" /> Excused: {counts.excused}
              </span>
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-800">
                <XCircle className="w-3.5 h-3.5 text-red-600" /> Absent: {counts.absent}
              </span>
              {counts.unmarked > 0 && (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-200/60 text-slate-600">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-500" /> Unmarked: {counts.unmarked}
                </span>
              )}
            </div>

            {canManageAttendance && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleMarkAllPresent}
                icon={<CheckCheck className="w-3.5 h-3.5 text-emerald-600" />}
              >
                Mark All Present
              </Button>
            )}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Input
            type="text"
            placeholder="Search members by name or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4 text-slate-400" />}
            aria-label="Search members"
          />
        </div>

        {/* Members Attendance Checklist Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[50vh] overflow-y-auto">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading members attendance roster...
            </div>
          ) : activeMembers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No active members in roster.{' '}
              <Link
                to="/admin/members"
                className="font-medium text-slate-900 underline hover:text-slate-700"
                onClick={onClose}
              >
                Register a member first.
              </Link>
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 italic">
              No members found matching &quot;{search}&quot;.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredMembers.map((member) => {
                const memberId = String(member._id);
                const currentStatus = attendanceState[memberId] || '';
                const memberNote = notesState[memberId] || '';
                const isDeactivated = Boolean(member.isDeactivated);
                const isNoteOpen = activeNoteMemberId === memberId;

                return (
                  <div
                    key={memberId}
                    className={`p-3 transition-colors ${
                      currentStatus === 'Present'
                        ? 'bg-emerald-50/20'
                        : currentStatus === 'Excused'
                        ? 'bg-amber-50/20'
                        : currentStatus === 'Absent'
                        ? 'bg-red-50/20'
                        : 'bg-white hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Member Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {member.firstName} {member.lastName}
                          </p>
                          {isDeactivated && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                              Deactivated (Read-Only)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>{member.clubRole || member.membershipType || 'Member'}</span>
                          {memberNote && !isNoteOpen && (
                            <span className="text-slate-600 italic truncate max-w-[200px]">
                              Note: {memberNote}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 3-State Touch-Friendly Segmented Toggle */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {/* Present Button */}
                        <button
                          type="button"
                          disabled={!canManageAttendance || isDeactivated}
                          onClick={() => handleStatusChange(memberId, 'Present')}
                          className={`min-w-[76px] h-10 min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                            currentStatus === 'Present'
                              ? 'bg-emerald-600 text-white shadow-none ring-2 ring-emerald-600/20'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95'
                          } ${!canManageAttendance || isDeactivated ? 'cursor-not-allowed opacity-60' : ''}`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Present</span>
                        </button>

                        {/* Excused Button */}
                        <button
                          type="button"
                          disabled={!canManageAttendance || isDeactivated}
                          onClick={() => handleStatusChange(memberId, 'Excused')}
                          className={`min-w-[76px] h-10 min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                            currentStatus === 'Excused'
                              ? 'bg-amber-600 text-white shadow-none ring-2 ring-amber-600/20'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95'
                          } ${!canManageAttendance || isDeactivated ? 'cursor-not-allowed opacity-60' : ''}`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Excused</span>
                        </button>

                        {/* Absent Button */}
                        <button
                          type="button"
                          disabled={!canManageAttendance || isDeactivated}
                          onClick={() => handleStatusChange(memberId, 'Absent')}
                          className={`min-w-[76px] h-10 min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                            currentStatus === 'Absent'
                              ? 'bg-red-600 text-white shadow-none ring-2 ring-red-600/20'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95'
                          } ${!canManageAttendance || isDeactivated ? 'cursor-not-allowed opacity-60' : ''}`}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Absent</span>
                        </button>

                        {/* Note Toggle Button */}
                        {canManageAttendance && !isDeactivated && (
                          <button
                            type="button"
                            onClick={() => setActiveNoteMemberId(isNoteOpen ? null : memberId)}
                            className={`p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors ${
                              memberNote ? 'text-slate-900 font-medium' : ''
                            }`}
                            title="Add Note"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Note Drawer for Member */}
                    {isNoteOpen && canManageAttendance && (
                      <div className="mt-2 pt-2 border-t border-slate-200 flex items-center gap-2">
                        <Input
                          type="text"
                          placeholder="Add attendance note (e.g. Arrived late, Travel excused)..."
                          value={notesState[memberId] || ''}
                          onChange={(e) =>
                            setNotesState((prev) => ({ ...prev, [memberId]: e.target.value }))
                          }
                          maxLength={100}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setActiveNoteMemberId(null)}
                        >
                          Done
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <span className="text-xs text-slate-500">
            {canManageAttendance
              ? `${counts.present + counts.excused + counts.absent} of ${counts.total} members marked.`
              : 'Read-only view. meetings:manage permission required to submit changes.'}
          </span>

          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
              {canManageAttendance ? 'Cancel' : 'Close'}
            </Button>
            {canManageAttendance && (
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting Checklist...' : 'Save Attendance'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AttendanceChecklistModal;
