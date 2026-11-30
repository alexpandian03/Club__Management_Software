import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import PageFormModal from './PageFormModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';
import { getPublicPageUrl } from '../../utils/publicUrl.js';
import { Plus, Search, Edit2, Archive, Globe, ExternalLink, RefreshCw } from 'lucide-react';

export const PagesListPage = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('pages:manage');

  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Modals & Dialogs
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPage, setEditingPage] = useState(null);

  const [publishTarget, setPublishTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchPages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {})
      };

      const res = await api.get('/pages', { params });
      setPages(res.data?.data || []);
      const pagination = res.data?.pagination || {};
      setTotalPages(pagination.totalPages || 1);
      setTotalItems(pagination.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load dynamic pages.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

  const handleOpenCreate = () => {
    setEditingPage(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (p) => {
    setEditingPage(p);
    setIsFormOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (!publishTarget) return;
    setActionLoading(true);
    try {
      await api.put(`/pages/${publishTarget._id}`, { status: 'Published' });
      toast.success(`Page "${publishTarget.title}" published successfully.`);
      setPublishTarget(null);
      fetchPages();
    } catch (err) {
      toast.error(err.message || 'Failed to publish page.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setActionLoading(true);
    try {
      // Backend DELETE /pages/:id soft-deletes / archives the page
      await api.delete(`/pages/${archiveTarget._id}`);
      toast.success(`Page "${archiveTarget.title}" archived successfully.`);
      setArchiveTarget(null);
      fetchPages();
    } catch (err) {
      toast.error(err.message || 'Failed to archive page.');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      header: 'Page Title',
      accessor: 'title',
      render: (_, row) => (
        <div>
          <span className="font-medium text-slate-900 block">{row.title}</span>
          {row.status === 'Published' && (
            <span className="text-xs text-slate-500 font-mono">
              /pages/{row.slug}
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Slug',
      accessor: 'slug',
      render: (_, row) => (
        <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
          {row.slug}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (_, row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Last Updated',
      accessor: 'updatedAt',
      render: (_, row) => (
        <span className="text-xs text-slate-600">
          {formatDate(row.updatedAt || row.createdAt)}
        </span>
      )
    },
    {
      header: 'Actions',
      accessor: '_id',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end space-x-2">
          {row.status === 'Published' && (
            <a
              href={getPublicPageUrl(`/pages/${row.slug}`)}
              className="inline-flex items-center text-xs text-slate-900 underline hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
              title="View Public Page"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" />
              View
            </a>
          )}

          {canManage && (
            <>
              {row.status !== 'Published' && row.status !== 'Archived' && (
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => setPublishTarget(row)}
                  icon={<Globe className="w-3 h-3 text-emerald-600" />}
                >
                  Publish
                </Button>
              )}

              <Button
                size="xs"
                variant="secondary"
                onClick={() => handleOpenEdit(row)}
                icon={<Edit2 className="w-3 h-3" />}
              >
                Edit
              </Button>

              {row.status !== 'Archived' && (
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => setArchiveTarget(row)}
                  className="text-amber-700 hover:text-amber-800"
                  icon={<Archive className="w-3 h-3" />}
                >
                  Archive
                </Button>
              )}
            </>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dynamic Pages"
        subtitle={loading ? 'Loading pages...' : `${totalItems} dynamic page${totalItems === 1 ? '' : 's'} recorded`}
        action={
          canManage && (
            <Button
              variant="primary"
              onClick={handleOpenCreate}
              icon={<Plus className="w-4 h-4" />}
            >
              Add Page
            </Button>
          )
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search pages by title or slug..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <label className="text-xs font-semibold text-slate-600">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 text-slate-800"
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
            <option value="Archived">Archived</option>
          </select>

          {(search || statusFilter) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Pages Table */}
      <DataTable
        columns={columns}
        data={Array.isArray(pages) ? pages : []}
        isLoading={loading}
        error={error}
        onRetry={fetchPages}
        emptyMessage="No dynamic pages found"
        isFiltered={Boolean(search || statusFilter)}
        noResultsMessage="No pages match your search."
        onClearFilters={() => {
          setSearch('');
          setStatusFilter('');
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

      {/* Create / Edit Page Modal */}
      {isFormOpen && (
        <PageFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          page={editingPage}
          onSuccess={fetchPages}
        />
      )}

      {/* Publish Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(publishTarget)}
        onClose={() => setPublishTarget(null)}
        onConfirm={handleConfirmPublish}
        title="Publish Page"
        message={`Are you sure you want to publish "${publishTarget?.title}"? This page will become immediately visible to the public at /pages/${publishTarget?.slug}.`}
        confirmLabel={actionLoading ? 'Publishing...' : 'Publish Live'}
        variant="primary"
      />

      {/* Archive ("Delete means Archive") Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleConfirmArchive}
        title="Archive Page"
        message={`Are you sure you want to archive "${archiveTarget?.title}"? Note: In this system, deleting a page archives it. The page will be hidden from the public website, but its records are retained for historical audit.`}
        confirmLabel={actionLoading ? 'Archiving...' : 'Archive Page'}
        variant="danger"
      />
    </div>
  );
};

export default PagesListPage;
