import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Eye, Edit2, Trash2, Globe, Users, CheckSquare } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import MeetingFormModal from './MeetingFormModal.jsx';
import AttendanceChecklistModal from './AttendanceChecklistModal.jsx';
import { Can } from '../../components/guards/Can.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';

export const MeetingsListPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canManage = hasPermission('meetings:manage');
  const canDelete = hasPermission('meetings:delete');

  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [typeFilter, setTypeFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [websiteFilter, setWebsiteFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [attendanceMeeting, setAttendanceMeeting] = useState(null);
  const [deletingMeeting, setDeletingMeeting] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchInput(val);
    setPage(1);
    setSearchQuery(val);
  };

  const {
    data: meetingsData,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: [
      'meetings-list',
      page,
      limit,
      typeFilter,
      startDateFilter,
      endDateFilter,
      websiteFilter,
      searchQuery
    ],
    queryFn: async () => {
      const params = { page, limit };
      if (typeFilter) params.meetingType = typeFilter;
      if (startDateFilter) params.startDate = startDateFilter;
      if (endDateFilter) params.endDate = endDateFilter;
      if (websiteFilter === 'true') params.isApprovedForWebsite = true;
      if (websiteFilter === 'false') params.isApprovedForWebsite = false;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.get('/meetings', { params });
      return res.data;
    }
  });

  const meetings = meetingsData?.data || [];
  const pagination = meetingsData?.pagination || { total: 0, totalPages: 1, page: 1, limit: 15 };

  const handleDelete = async () => {
    if (!deletingMeeting) return;
    setIsDeleting(true);
    try {
      await api.delete(`/meetings/${deletingMeeting._id}`);
      toast?.showSuccess?.('Meeting deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
      setDeletingMeeting(null);
    } catch (err) {
      toast?.showError?.(err.message || 'Failed to delete meeting.');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      header: 'Meeting Title',
      accessor: 'title',
      render: (_, row) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/admin/meetings/${row._id}`)}
            className="text-sm font-semibold text-slate-900 hover:underline text-left line-clamp-1 transition-colors"
          >
            {row.title}
          </button>
          {row.venue && (
            <span className="text-xs text-slate-500 block truncate">{row.venue}</span>
          )}
        </div>
      )
    },
    {
      header: 'Type',
      accessor: 'meetingType',
      render: (_, row) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800">
          {row.meetingType || 'Regular'}
        </span>
      )
    },
    {
      header: 'Date & Time',
      accessor: 'meetingDate',
      render: (_, row) => (
        <div className="text-xs text-slate-600">
          <span className="font-medium text-slate-800 block whitespace-nowrap">
            {formatDate(row.meetingDate)}
          </span>
          <span className="text-slate-500">
            {row.startTime} {row.endTime ? `– ${row.endTime}` : ''}
          </span>
        </div>
      )
    },
    {
      header: 'Attendance',
      accessor: 'attendance',
      render: (_, row) => {
        const total = Array.isArray(row.attendance) ? row.attendance.length : 0;
        const present = Array.isArray(row.attendance)
          ? row.attendance.filter((a) => a.status === 'Present').length
          : 0;

        return (
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-emerald-700">{present}</span>
            <span className="text-slate-400">/</span>
            <span>{total} recorded</span>
          </div>
        );
      }
    },
    {
      header: 'Website Display',
      accessor: 'isApprovedForWebsite',
      render: (_, row) => (
        row.isApprovedForWebsite ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Globe className="w-3 h-3" /> Public
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            Not public
          </span>
        )
      )
    },
    {
      header: 'Actions',
      accessor: '_id',
      className: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => navigate(`/admin/meetings/${row._id}`)}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setAttendanceMeeting(row)}
            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
            title={canManage ? 'Mark Attendance' : 'View Attendance'}
          >
            <CheckSquare className="w-4 h-4" />
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setEditingMeeting(row)}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
              title="Edit Meeting"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeletingMeeting(row)}
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Delete Meeting"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ];

  const totalMeetings = pagination.totalCount || pagination.total || meetings.length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <PageHeader
        title="Club Meetings & Minutes"
        subtitle={
          totalMeetings
            ? `${totalMeetings} club meeting${totalMeetings === 1 ? '' : 's'} recorded`
            : 'Schedule meetings, log member attendance checklists, record official minutes, and publish to public calendar.'
        }
        actions={
          <Can I="meetings:manage">
            <Button
              type="button"
              variant="primary"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Record Meeting
            </Button>
          </Can>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        {/* Search Box */}
        <div className="flex-1 relative">
          <Input
            type="text"
            placeholder="Search meetings by title..."
            value={searchInput}
            onChange={handleSearchChange}
            icon={<Search className="w-4 h-4 text-slate-400" />}
            aria-label="Search meetings"
          />
        </div>

        {/* Meeting Type Filter */}
        <div className="w-full sm:w-48">
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Meeting Types' },
              { value: 'Regular', label: 'Regular' },
              { value: 'Board', label: 'Board' },
              { value: 'AGM', label: 'AGM' },
              { value: 'Fellowship', label: 'Fellowship' },
              { value: 'Committee', label: 'Committee' }
            ]}
            aria-label="Filter by meeting type"
          />
        </div>

        {/* From Date */}
        <div className="w-full sm:w-40">
          <Input
            type="date"
            value={startDateFilter}
            onChange={(e) => {
              setStartDateFilter(e.target.value);
              setPage(1);
            }}
            placeholder="From Date"
            aria-label="Filter from date"
          />
        </div>

        {/* Website Filter */}
        <div className="w-full sm:w-48">
          <Select
            value={websiteFilter}
            onChange={(e) => {
              setWebsiteFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Website States' },
              { value: 'true', label: 'Public (Approved)' },
              { value: 'false', label: 'Not public (Unapproved)' }
            ]}
            aria-label="Filter by website state"
          />
        </div>

        {(searchInput || typeFilter || startDateFilter || websiteFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('');
              setSearchQuery('');
              setTypeFilter('');
              setStartDateFilter('');
              setEndDateFilter('');
              setWebsiteFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Meetings Table */}
      <DataTable
        columns={columns}
        data={meetings}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        emptyMessage="No meetings yet"
        emptySubtext="Scheduled meetings and minutes will appear here once recorded."
        isFiltered={Boolean(searchQuery || typeFilter || startDateFilter || websiteFilter)}
        noResultsMessage="No matching meetings found"
        noResultsSubtext="No meetings match your active search and filter criteria. Try resetting your filters."
        onClearFilters={() => {
          setSearchInput('');
          setSearchQuery('');
          setTypeFilter('');
          setStartDateFilter('');
          setEndDateFilter('');
          setWebsiteFilter('');
          setPage(1);
        }}
        emptyAction={
          hasPermission('meetings:manage') && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Record First Meeting
            </Button>
          )
        }
      />

      {pagination.totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
        />
      )}

      {/* Create Modal */}
      {isCreateModalOpen && (
        <MeetingFormModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
            toast?.showSuccess?.('Meeting recorded successfully.');
          }}
        />
      )}

      {/* Edit Modal */}
      {editingMeeting && (
        <MeetingFormModal
          isOpen={Boolean(editingMeeting)}
          onClose={() => setEditingMeeting(null)}
          meeting={editingMeeting}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
            toast?.showSuccess?.('Meeting updated successfully.');
            setEditingMeeting(null);
          }}
        />
      )}

      {/* Attendance Checklist Modal */}
      {attendanceMeeting && (
        <AttendanceChecklistModal
          isOpen={Boolean(attendanceMeeting)}
          onClose={() => setAttendanceMeeting(null)}
          meetingId={attendanceMeeting._id}
          meetingTitle={attendanceMeeting.title}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['meetings-list'] });
          }}
        />
      )}

      {/* Delete Confirmation */}
      {deletingMeeting && (
        <ConfirmDialog
          isOpen={Boolean(deletingMeeting)}
          onClose={() => setDeletingMeeting(null)}
          onConfirm={handleDelete}
          title="Delete Meeting Record"
          message={`Are you sure you want to soft-delete "${deletingMeeting.title}"?`}
          confirmText={isDeleting ? 'Deleting...' : 'Delete Meeting'}
          variant="danger"
        />
      )}
    </div>
  );
};

export default MeetingsListPage;
