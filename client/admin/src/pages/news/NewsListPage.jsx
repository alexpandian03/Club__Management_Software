import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import NewsFormModal from './NewsFormModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';
import { getPublicPageUrl } from '../../utils/publicUrl.js';
import { Plus, Search, Edit2, Archive, Globe, ExternalLink, Filter } from 'lucide-react';

export const NewsListPage = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('news:manage');

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Modals & Dialogs
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);

  const [publishTarget, setPublishTarget] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter.trim() ? { category: categoryFilter.trim() } : {}),
        ...(tagFilter.trim() ? { tag: tagFilter.trim() } : {})
      };

      const res = await api.get('/news', { params });
      setArticles(res.data?.data || []);
      const pagination = res.data?.pagination || {};
      setTotalPages(pagination.totalPages || 1);
      setTotalItems(pagination.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load news articles.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter, categoryFilter, tagFilter]);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  const handleOpenCreate = () => {
    setEditingArticle(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (art) => {
    setEditingArticle(art);
    setIsFormOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (!publishTarget) return;
    setActionLoading(true);
    try {
      await api.put(`/news/${publishTarget._id}`, { status: 'Published' });
      toast.success(`Article "${publishTarget.title}" published successfully.`);
      setPublishTarget(null);
      fetchNews();
    } catch (err) {
      toast.error(err.message || 'Failed to publish article.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setActionLoading(true);
    try {
      await api.delete(`/news/${archiveTarget._id}`);
      toast.success(`Article "${archiveTarget.title}" archived successfully.`);
      setArchiveTarget(null);
      fetchNews();
    } catch (err) {
      toast.error(err.message || 'Failed to archive article.');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      header: 'Article Title',
      accessor: 'title',
      render: (_, row) => (
        <div>
          <span className="font-medium text-slate-900 block">{row.title}</span>
          <span className="text-xs text-slate-500 font-mono">/news/{row.slug}</span>
        </div>
      )
    },
    {
      header: 'Category',
      accessor: 'category',
      render: (_, row) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
          {row.category || 'News'}
        </span>
      )
    },
    {
      header: 'Author',
      accessor: 'authorId',
      render: (_, row) => (
        <span className="text-xs text-slate-600">
          {row.authorId?.name || row.authorName || '—'}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (_, row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Published Date',
      accessor: 'publishedAt',
      render: (_, row) => (
        <span className="text-xs text-slate-600">
          {row.publishedAt ? formatDate(row.publishedAt) : '—'}
        </span>
      )
    },
    {
      header: 'Tags',
      accessor: 'tags',
      render: (_, row) => (
        <div className="flex flex-wrap gap-1 max-w-[180px]">
          {Array.isArray(row.tags) && row.tags.length > 0 ? (
            row.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono"
              >
                #{tag}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">—</span>
          )}
          {row.tags?.length > 3 && (
            <span className="text-[10px] text-slate-500">+{row.tags.length - 3}</span>
          )}
        </div>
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
              href={getPublicPageUrl(`/news/${row.slug}`)}
              className="inline-flex items-center text-xs text-slate-900 underline hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
              title="View Article"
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
        title="News & Articles"
        subtitle={loading ? 'Loading news articles...' : `${totalItems} news article${totalItems === 1 ? '' : 's'} recorded`}
        action={
          canManage && (
            <Button
              variant="primary"
              onClick={handleOpenCreate}
              icon={<Plus className="w-4 h-4" />}
            >
              Add Article
            </Button>
          )
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search articles..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white"
          />
        </div>

        <div className="w-full sm:w-40">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 text-slate-800"
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <div className="w-full sm:w-44">
          <input
            type="text"
            placeholder="Filter by category..."
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white text-slate-800"
          />
        </div>

        <div className="w-full sm:w-40">
          <input
            type="text"
            placeholder="Filter by #tag..."
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900 bg-white text-slate-800"
          />
        </div>

        {(search || statusFilter || categoryFilter || tagFilter) && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatusFilter('');
              setCategoryFilter('');
              setTagFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* News Table */}
      <DataTable
        columns={columns}
        data={Array.isArray(articles) ? articles : []}
        isLoading={loading}
        error={error}
        onRetry={fetchNews}
        emptyMessage="No news articles found"
        isFiltered={Boolean(search || statusFilter || categoryFilter || tagFilter)}
        noResultsMessage="No articles match your search."
        onClearFilters={() => {
          setSearch('');
          setStatusFilter('');
          setCategoryFilter('');
          setTagFilter('');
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

      {/* Create / Edit News Modal */}
      {isFormOpen && (
        <NewsFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          article={editingArticle}
          onSuccess={fetchNews}
        />
      )}

      {/* Publish Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(publishTarget)}
        onClose={() => setPublishTarget(null)}
        onConfirm={handleConfirmPublish}
        title="Publish Article"
        message={`Are you sure you want to publish "${publishTarget?.title}"? It will become live immediately.`}
        confirmLabel={actionLoading ? 'Publishing...' : 'Publish Live'}
        variant="primary"
      />

      {/* Archive Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleConfirmArchive}
        title="Archive Article"
        message={`Are you sure you want to archive "${archiveTarget?.title}"? The article will be hidden from the website, but preserved in records.`}
        confirmLabel={actionLoading ? 'Archiving...' : 'Archive Article'}
        variant="danger"
      />
    </div>
  );
};

export default NewsListPage;
