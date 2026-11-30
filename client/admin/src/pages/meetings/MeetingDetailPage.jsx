import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock as ClockIcon,
  Globe,
  Edit2,
  Trash2,
  FileText,
  CheckSquare
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import SafeHtml from '../../components/common/SafeHtml.jsx';
import MeetingFormModal from './MeetingFormModal.jsx';
import AttendanceChecklistModal from './AttendanceChecklistModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';

export const MeetingDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const canManage = hasPermission('meetings:manage');
  const canDelete = hasPermission('meetings:delete');

  const {
    data: meeting,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['meeting-detail', id],
    queryFn: async () => {
      const res = await api.get(`/meetings/${id}`);
      return res.data?.data;
    }
  });

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/meetings/${id}`);
      toast?.showSuccess?.('Meeting deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
      navigate('/admin/meetings');
    } catch (err) {
      toast?.showError?.(err.message || 'Failed to delete meeting.');
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  if (isLoading) return <LoadingScreen message="Loading meeting details..." />;
  if (error || !meeting) {
    return (
      <div className="p-6">
        <ErrorState
          title="Meeting Not Found"
          message={error?.message || 'Unable to retrieve meeting record.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  const attendanceCounts = meeting.attendanceCounts || {
    total: 0,
    present: 0,
    excused: 0,
    absent: 0
  };

  const attendancePercentage =
    attendanceCounts.total > 0
      ? Math.round((attendanceCounts.present / attendanceCounts.total) * 100)
      : 0;

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-6xl mx-auto">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/admin/meetings')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Meetings</span>
        </button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setIsAttendanceModalOpen(true)}
            icon={<CheckSquare className="w-3.5 h-3.5" />}
          >
            {canManage ? 'Mark Attendance' : 'View Attendance'}
          </Button>

          {canManage && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
              icon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Edit Meeting
            </Button>
          )}

          {canDelete && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => setIsDeleteDialogOpen(true)}
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Main Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 uppercase tracking-wide">
                {meeting.meetingType || 'Regular'} Meeting
              </span>

              {meeting.isApprovedForWebsite ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Globe className="w-3 h-3" /> Public on Website
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Internal / Not public
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{meeting.title}</h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(meeting.meetingDate)}
              </span>

              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {meeting.startTime} {meeting.endTime ? `– ${meeting.endTime}` : ''}
              </span>

              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Venue: <strong className="text-slate-800 font-semibold">{meeting.venue}</strong>
              </span>
            </div>
          </div>

          {/* Attendance Metric Snapshot */}
          <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-6">
            <div className="text-center px-2">
              <div className="text-xs text-slate-500 font-medium mb-1 flex items-center justify-center gap-1">
                <Users className="w-3.5 h-3.5" /> Total Roster
              </div>
              <p className="text-xl font-bold text-slate-900">{attendanceCounts.total}</p>
            </div>

            <div className="text-center px-2">
              <div className="text-xs text-emerald-600 font-medium mb-1 flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Present
              </div>
              <p className="text-xl font-bold text-emerald-700">{attendanceCounts.present}</p>
            </div>

            <div className="text-center px-2">
              <div className="text-xs text-slate-500 font-medium mb-1">Attendance Rate</div>
              <p className="text-xl font-bold text-slate-900">{attendancePercentage}%</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-6 border-b border-slate-200 mt-6 -mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'overview'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Overview & Minutes
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'attendance'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Attendance Roster ({meeting.attendance?.length || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guests')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'guests'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Guests & Sponsors
          </button>
        </div>
      </div>

      {/* Tab 1: Overview & Minutes */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Agenda Outline */}
          {meeting.description && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-none space-y-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Agenda Outline
              </h3>
              <p className="text-sm text-slate-700">{meeting.description}</p>
            </div>
          )}

          {/* Minutes of Meeting */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Minutes of Meeting (MoM)
            </h3>
            {meeting.minutesOfMeeting ? (
              <div className="pt-1">
                <SafeHtml html={meeting.minutesOfMeeting} />
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">No formal minutes recorded yet.</p>
            )}
          </div>

          {/* Photo Gallery */}
          {Array.isArray(meeting.photos) && meeting.photos.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Meeting Photos ({meeting.photos.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {meeting.photos.map((photo, index) => (
                  <a
                    key={index}
                    href={photo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100 block"
                  >
                    <img
                      src={photo}
                      alt={`Meeting photo ${index + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Documents */}
          {Array.isArray(meeting.documents) && meeting.documents.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Meeting Documents ({meeting.documents.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {meeting.documents.map((doc, index) => {
                  const fileName = doc.split('/').pop() || `Document ${index + 1}`;
                  return (
                    <a
                      key={index}
                      href={doc}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center gap-3 transition-colors"
                    >
                      <FileText className="w-5 h-5 text-slate-600 flex-shrink-0" />
                      <span className="text-xs font-medium text-slate-800 truncate">{fileName}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Attendance Roster */}
      {activeTab === 'attendance' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Recorded Member Attendance ({meeting.attendance?.length || 0})
            </h3>
            {canManage && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsAttendanceModalOpen(true)}
                icon={<CheckSquare className="w-3.5 h-3.5" />}
              >
                Update Attendance Checklist
              </Button>
            )}
          </div>

          {Array.isArray(meeting.attendance) && meeting.attendance.length > 0 ? (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {meeting.attendance.map((rec, index) => {
                const member = rec.memberId;
                const name =
                  member && typeof member === 'object'
                    ? `${member.firstName || ''} ${member.lastName || ''}`.trim()
                    : 'Unknown Member';
                const status = rec.status;

                return (
                  <div key={index} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{name}</p>
                      {rec.notes && <p className="text-slate-500 italic">Note: {rec.notes}</p>}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold ${
                        status === 'Present'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : status === 'Excused'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {status === 'Present' && <CheckCircle2 className="w-3 h-3" />}
                      {status === 'Excused' && <ClockIcon className="w-3 h-3" />}
                      {status === 'Absent' && <XCircle className="w-3 h-3" />}
                      <span>{status}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 italic">
              No attendance recorded yet. Click &quot;Mark Attendance&quot; to submit checklist.
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Guests & Sponsors */}
      {activeTab === 'guests' && (
        <div className="space-y-6">
          {/* Special Guests */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Special Guests & Keynote Dignitaries ({meeting.specialGuests?.length || 0})
            </h3>
            {Array.isArray(meeting.specialGuests) && meeting.specialGuests.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {meeting.specialGuests.map((guest, idx) => (
                  <div key={idx} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-1">
                    <p className="text-xs font-bold text-slate-900">{guest.name}</p>
                    {guest.designation && <p className="text-[11px] text-slate-600">{guest.designation}</p>}
                    {guest.organization && (
                      <p className="text-[11px] text-slate-500">{guest.organization}</p>
                    )}
                    {guest.invitedBy && (
                      <p className="text-[10px] text-slate-600 italic">Invited by: {guest.invitedBy}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No special guests listed.</p>
            )}
          </div>

          {/* Visiting Guests */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Visiting Guests (Private/Internal) ({meeting.guests?.length || 0})
            </h3>
            {Array.isArray(meeting.guests) && meeting.guests.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {meeting.guests.map((guest, idx) => (
                  <div key={idx} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-1">
                    <p className="text-xs font-bold text-slate-900">{guest.name}</p>
                    {guest.designation && <p className="text-[11px] text-slate-600">{guest.designation}</p>}
                    {guest.organization && (
                      <p className="text-[11px] text-slate-500">{guest.organization}</p>
                    )}
                    {guest.invitedBy && (
                      <p className="text-[10px] text-slate-600 italic">Invited by: {guest.invitedBy}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No visiting guests listed.</p>
            )}
          </div>

          {/* Sponsors */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Fellowship & Meal Hosts / Sponsors ({meeting.sponsors?.length || 0})
            </h3>
            {Array.isArray(meeting.sponsors) && meeting.sponsors.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {meeting.sponsors.map((s, idx) => (
                  <div key={idx} className="p-3 border border-slate-200 rounded-lg bg-slate-50 flex items-center gap-3">
                    {s.logoUrl ? (
                      <img
                        src={s.logoUrl}
                        alt={s.name}
                        className="w-10 h-10 object-contain rounded bg-white border border-slate-200 p-0.5"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs uppercase">
                        {s.name?.slice(0, 2) || 'SP'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{s.name}</p>
                      {s.description && (
                        <p className="text-[11px] text-slate-500 truncate">{s.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No fellowship sponsors listed.</p>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && (
        <MeetingFormModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          meeting={meeting}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
            toast?.showSuccess?.('Meeting updated successfully.');
          }}
        />
      )}

      {/* Attendance Checklist Modal */}
      {isAttendanceModalOpen && (
        <AttendanceChecklistModal
          isOpen={isAttendanceModalOpen}
          onClose={() => setIsAttendanceModalOpen(false)}
          meetingId={meeting._id}
          meetingTitle={meeting.title}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
          }}
        />
      )}

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete Meeting Record"
        message={`Are you sure you want to soft-delete "${meeting.title}"? This meeting record will be archived. Attendance summaries and linked ledger entries will remain intact.`}
        confirmText={isDeleting ? 'Deleting...' : 'Delete Meeting'}
        variant="danger"
      />
    </div>
  );
};

export default MeetingDetailPage;
