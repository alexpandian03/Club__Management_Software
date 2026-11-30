import React, { useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useEnquiryCounts } from '../../hooks/useEnquiryCounts.js';
import api from '../../services/api.js';
import { formatDate, formatDateTime } from '../../utils/formatters.js';
import {
  Inbox,
  Search,
  Mail,
  Phone,
  Clock,
  Send,
  X,
  MessageSquare,
  User,
  AlertCircle,
  Loader2
} from 'lucide-react';

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'New', label: 'New' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
  { key: 'Archived', label: 'Archived' }
];

export const EnquiriesInboxPage = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { newCount } = useEnquiryCounts({ enableFetch: false });
  // Club Admin and Super Admin have enquiries:manage; Content Manager has only enquiries:read
  const canManage = hasPermission('enquiries:manage');

  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Tab & Filters
  const [selectedStatus, setSelectedStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Selected enquiry for detail drawer
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [isNoteSubmitting, setIsNoteSubmitting] = useState(false);
  const [isStatusSubmitting, setIsStatusSubmitting] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit,
        ...(selectedStatus ? { status: selectedStatus } : {}),
        ...(search.trim() ? { search: search.trim() } : {})
      };

      const res = await api.get('/enquiries', { params });
      setEnquiries(res.data?.data || []);
      const pagination = res.data?.pagination || {};
      setTotalPages(pagination.totalPages || 1);
      setTotalItems(pagination.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load enquiries.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, selectedStatus, search]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  // Open detail drawer and fetch full enquiry including notes thread
  const handleSelectEnquiry = async (enquiry) => {
    setSelectedEnquiry(enquiry);
    setNewNoteText('');
    setDetailLoading(true);
    try {
      const res = await api.get(`/enquiries/${enquiry._id}`);
      setSelectedEnquiry(res.data?.data || enquiry);
    } catch {
      // fallback to row data
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedEnquiry(null);
    setNewNoteText('');
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedEnquiry || !canManage || newStatus === selectedEnquiry.status) return;

    setIsStatusSubmitting(true);
    try {
      const res = await api.patch(`/enquiries/${selectedEnquiry._id}/status`, {
        status: newStatus
      });
      const updated = res.data?.data || { ...selectedEnquiry, status: newStatus };
      setSelectedEnquiry(updated);
      toast.success(`Enquiry status changed to ${newStatus}.`);
      queryClient.invalidateQueries({ queryKey: ['enquiries', 'counts'] });
      fetchEnquiries();
    } catch (err) {
      toast.error(err.message || 'Failed to update enquiry status.');
    } finally {
      setIsStatusSubmitting(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNoteText.trim() || !selectedEnquiry || !canManage) return;

    setIsNoteSubmitting(true);
    try {
      const res = await api.patch(`/enquiries/${selectedEnquiry._id}/status`, {
        status: selectedEnquiry.status,
        note: newNoteText.trim()
      });
      const updated = res.data?.data;
      if (updated) {
        setSelectedEnquiry(updated);
      }
      setNewNoteText('');
      toast.success('Internal note appended.');
      fetchEnquiries();
    } catch (err) {
      toast.error(err.message || 'Failed to append note.');
    } finally {
      setIsNoteSubmitting(false);
    }
  };

  const columns = [
    {
      header: 'Sender',
      accessor: 'name',
      render: (_, row) => {
        const isNew = row.status === 'New';
        return (
          <div className="flex items-center space-x-2">
            {isNew && (
              <span
                className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0"
                title="Unread New Enquiry"
              />
            )}
            <div className="truncate">
              <span
                className={`block truncate ${
                  isNew ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                }`}
              >
                {row.name}
              </span>
              <span className="text-xs text-slate-500 block truncate">{row.email}</span>
            </div>
          </div>
        );
      }
    },
    {
      header: 'Subject',
      accessor: 'subject',
      render: (_, row) => {
        const isNew = row.status === 'New';
        return (
          <div className="max-w-md truncate">
            <span
              className={`block truncate ${
                isNew ? 'font-semibold text-slate-900' : 'text-slate-700'
              }`}
            >
              {row.subject}
            </span>
            <span className="text-xs text-slate-500 truncate block">
              {row.message ? row.message.substring(0, 80) : ''}...
            </span>
          </div>
        );
      }
    },
    {
      header: 'Received',
      accessor: 'createdAt',
      render: (_, row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {formatDateTime(row.createdAt)}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (_, row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Notes',
      accessor: 'notes',
      render: (_, row) => (
        <span className="text-xs text-slate-500">
          {Array.isArray(row.notes) && row.notes.length > 0 ? (
            <span className="inline-flex items-center space-x-1">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
              <span>{row.notes.length}</span>
            </span>
          ) : (
            '—'
          )}
        </span>
      )
    },
    {
      header: 'Action',
      accessor: '_id',
      align: 'right',
      render: (_, row) => (
        <Button
          size="xs"
          variant="secondary"
          onClick={() => handleSelectEnquiry(row)}
        >
          View
        </Button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Public Enquiries Inbox"
        subtitle={loading ? 'Loading enquiries...' : `${totalItems} inbound message${totalItems === 1 ? '' : 's'} recorded`}
      />

      {/* Status Tabs per requirements (counts shown only if API provides them; never client-summed) */}
      <div className="flex border-b border-slate-200 space-x-1 bg-white px-4 pt-2 rounded-t-xl">
        {STATUS_TABS.map((tab) => {
          const isActive = selectedStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setSelectedStatus(tab.key);
                setPage(1);
              }}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              {tab.key === 'New' && newCount > 0 ? `${tab.label} (${newCount})` : tab.label}
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone, or subject..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white"
          />
        </div>

        <div className="flex items-center gap-3">
          {search && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
            >
              Clear search
            </Button>
          )}
          <span className="text-xs text-slate-500 hidden sm:inline">
            Showing newest inquiries first
          </span>
        </div>
      </div>

      {/* Enquiries Table */}
      <DataTable
        columns={columns}
        data={Array.isArray(enquiries) ? enquiries : []}
        isLoading={loading}
        error={error}
        onRetry={fetchEnquiries}
        emptyMessage="No enquiries in this view"
        isFiltered={Boolean(search)}
        noResultsMessage="No enquiries match your search."
        onClearFilters={() => {
          setSearch('');
          setPage(1);
        }}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          pageSize={limit}
        />
      )}

      {/* Detail Panel / Drawer (Slide-Over) */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-sm flex justify-end">
          <div
            className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
            role="dialog"
            aria-modal="true"
          >
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2">
                <StatusBadge status={selectedEnquiry.status} />
                <span className="text-xs text-slate-500 font-mono">
                  ID: {selectedEnquiry._id}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors"
                title="Close Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading ? (
                <div className="flex justify-center items-center py-16 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mr-2" />
                  <span>Loading details...</span>
                </div>
              ) : (
                <>
                  {/* Sender Profile Details */}
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center font-bold text-sm">
                        {selectedEnquiry.name ? selectedEnquiry.name.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div>
                        {/* Security: Render name strictly as plain text */}
                        <h3 className="font-semibold text-slate-900 text-base select-text whitespace-pre-wrap">
                          {selectedEnquiry.name}
                        </h3>
                        <div className="flex items-center space-x-3 text-xs text-slate-600 mt-0.5">
                          {/* Clickable mailto link */}
                          <a
                            href={`mailto:${selectedEnquiry.email}`}
                            className="inline-flex items-center text-slate-900 hover:underline"
                          >
                            <Mail className="w-3.5 h-3.5 mr-1" />
                            {selectedEnquiry.email}
                          </a>

                          {/* Clickable tel link */}
                          {selectedEnquiry.phone && (
                            <a
                              href={`tel:${selectedEnquiry.phone}`}
                              className="inline-flex items-center text-slate-900 hover:underline"
                            >
                              <Phone className="w-3.5 h-3.5 mr-1" />
                              {selectedEnquiry.phone}
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center text-xs text-slate-500 pt-2 border-t border-slate-200">
                      <Clock className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                      <span>Received: {formatDateTime(selectedEnquiry.createdAt)}</span>
                    </div>
                  </div>

                  {/* Status Control (Only for users with enquiries:manage) */}
                  {canManage ? (
                    <div className="bg-white p-3.5 rounded-lg border border-slate-200 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Status:
                      </label>
                      <select
                        value={selectedEnquiry.status}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        disabled={isStatusSubmitting}
                        className="text-xs font-semibold border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-900 text-slate-900"
                      >
                        <option value="New">New</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Archived">Archived</option>
                      </select>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 italic bg-slate-50 p-2.5 rounded border border-slate-200">
                      Status is managed by Club Admin.
                    </div>
                  )}

                  {/* Subject & Message Content (Strictly Plain Text with whitespace-pre-wrap) */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Subject
                    </h4>
                    {/* Security: plain text rendering */}
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm font-semibold text-slate-900 whitespace-pre-wrap select-text">
                      {selectedEnquiry.subject}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Visitor Message
                    </h4>
                    {/* Security: plain text rendering */}
                    <div className="p-4 bg-white rounded-lg border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap select-text min-h-[100px]">
                      {selectedEnquiry.message}
                    </div>
                  </div>

                  {/* Internal Notes Thread (Append-Only) */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center">
                        <MessageSquare className="w-4 h-4 mr-1.5 text-slate-500" />
                        Internal Notes Thread ({selectedEnquiry.notes?.length || 0})
                      </h4>
                      <span className="text-[11px] text-slate-400">Append-only audit trail</span>
                    </div>

                    {/* Notes List */}
                    <div className="space-y-2.5 max-h-60 overflow-y-auto">
                      {Array.isArray(selectedEnquiry.notes) && selectedEnquiry.notes.length > 0 ? (
                        selectedEnquiry.notes.map((noteItem, idx) => (
                          <div
                            key={idx}
                            className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between text-slate-500">
                              <span className="font-semibold text-slate-700">
                                {noteItem.authorName || 'Staff'}
                              </span>
                              <span>{formatDateTime(noteItem.createdAt)}</span>
                            </div>
                            {/* Security: note rendered as plain text */}
                            <p className="text-slate-800 whitespace-pre-wrap select-text">
                              {noteItem.note}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400 italic py-2">
                          No internal notes recorded yet.
                        </p>
                      )}
                    </div>

                    {/* Append Note Input (Hidden/Disabled for Content Manager who lacks enquiries:manage) */}
                    {canManage && (
                      <form onSubmit={handleAddNote} className="pt-2 space-y-2">
                        <textarea
                          rows={2}
                          placeholder="Add an internal note for club officers (never shared with visitor)..."
                          value={newNoteText}
                          onChange={(e) => setNewNoteText(e.target.value)}
                          maxLength={1000}
                          className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 resize-none bg-white text-slate-800"
                        />
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            size="sm"
                            variant="primary"
                            disabled={!newNoteText.trim() || isNoteSubmitting}
                            icon={
                              isNoteSubmitting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )
                            }
                          >
                            {isNoteSubmitting ? 'Appending...' : 'Append Note'}
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnquiriesInboxPage;
