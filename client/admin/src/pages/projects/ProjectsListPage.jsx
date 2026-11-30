import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Eye, Edit2, Trash2, Globe, Users, Timer } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ProjectFormModal from './ProjectFormModal.jsx';
import { Can } from '../../components/guards/Can.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatDate } from '../../utils/formatters.js';

export const ProjectsListPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [statusFilter, setStatusFilter] = useState('');
  const [websiteFilter, setWebsiteFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search query
  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchInput(val);
    setPage(1);
    setSearchQuery(val);
  };

  const {
    data: projectsData,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: ['projects-list', page, limit, statusFilter, websiteFilter, searchQuery],
    queryFn: async () => {
      const params = {
        page,
        limit
      };
      if (statusFilter) params.status = statusFilter;
      if (websiteFilter === 'true') params.isApprovedForWebsite = true;
      if (websiteFilter === 'false') params.isApprovedForWebsite = false;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.get('/projects', { params });
      return res.data;
    }
  });

  const projects = projectsData?.data || [];
  const pagination = projectsData?.pagination || { total: 0, totalPages: 1, page: 1, limit: 15 };

  const handleDelete = async () => {
    if (!deletingProject) return;
    setIsDeleting(true);
    try {
      await api.delete(`/projects/${deletingProject._id}`);
      toast?.showSuccess?.('Project deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['projects-list'] });
      setDeletingProject(null);
    } catch (err) {
      toast?.showError?.(err.message || 'Failed to delete project.');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      header: 'Project / Category',
      accessor: 'title',
      render: (_, row) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/admin/projects/${row._id}`)}
            className="text-sm font-semibold text-slate-900 hover:underline text-left line-clamp-1 transition-colors"
          >
            {row.title}
          </button>
          {row.category && (
            <span className="text-xs text-slate-500 block truncate">{row.category}</span>
          )}
        </div>
      )
    },
    {
      header: 'Chairman',
      accessor: 'chairmanId',
      render: (_, row) => {
        const name =
          row.chairmanId && typeof row.chairmanId === 'object'
            ? `${row.chairmanId.firstName || ''} ${row.chairmanId.lastName || ''}`.trim()
            : '—';
        return <span className="text-sm text-slate-800 font-medium">{name}</span>;
      }
    },
    {
      header: 'Dates',
      accessor: 'startDate',
      render: (_, row) => (
        <span className="text-xs text-slate-600 block whitespace-nowrap">
          {formatDate(row.startDate)} – {formatDate(row.endDate)}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (_, row) => <StatusBadge status={row.status || 'Upcoming'} />
    },
    {
      header: 'Impact',
      accessor: 'beneficiaryCount',
      render: (_, row) => (
        <div className="text-xs text-slate-600 space-y-0.5">
          <span className="flex items-center gap-1 font-medium text-slate-800">
            <Users className="w-3 h-3 text-slate-400" /> {row.beneficiaryCount || 0} lives
          </span>
          <span className="flex items-center gap-1 text-[11px] text-slate-500">
            <Timer className="w-3 h-3 text-slate-400" /> {row.manHours || 0} hrs
          </span>
        </div>
      )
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
            onClick={() => navigate(`/admin/projects/${row._id}`)}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>

          {row.canEdit && (
            <button
              type="button"
              onClick={() => setEditingProject(row)}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
              title="Edit Project"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          )}

          {row.canDelete && (
            <button
              type="button"
              onClick={() => setDeletingProject(row)}
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Delete Project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ];

  const totalProjects = pagination.totalCount || pagination.total || projects.length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <PageHeader
        title="Community Service Projects"
        subtitle={
          totalProjects
            ? `${totalProjects} community service project${totalProjects === 1 ? '' : 's'} recorded`
            : 'Manage civic projects, community beneficiaries, volunteer hours, and website showcase approvals.'
        }
        actions={
          <Can I="projects:create">
            <Button
              type="button"
              variant="primary"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Add Project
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
            placeholder="Search projects by title..."
            value={searchInput}
            onChange={handleSearchChange}
            icon={<Search className="w-4 h-4 text-slate-400" />}
            aria-label="Search projects"
          />
        </div>

        {/* Status Filter */}
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Lifecycle Statuses' },
              { value: 'Upcoming', label: 'Upcoming' },
              { value: 'Ongoing', label: 'Ongoing' },
              { value: 'Completed', label: 'Completed' }
            ]}
            aria-label="Filter by lifecycle status"
          />
        </div>

        {/* Website Approval Filter */}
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

        {(searchInput || statusFilter || websiteFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('');
              setSearchQuery('');
              setStatusFilter('');
              setWebsiteFilter('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Projects Table */}
      <DataTable
        columns={columns}
        data={projects}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error?.message}
        onRetry={refetch}
        emptyMessage="No projects yet"
        emptySubtext="Community service projects will appear here once created."
        isFiltered={Boolean(searchQuery || statusFilter || websiteFilter)}
        noResultsMessage="No matching projects found"
        noResultsSubtext="No projects match your active search and filter criteria. Try resetting your filters."
        onClearFilters={() => {
          setSearchInput('');
          setSearchQuery('');
          setStatusFilter('');
          setWebsiteFilter('');
          setPage(1);
        }}
        emptyAction={
          hasPermission('projects:create') && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Add First Project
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
        <ProjectFormModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['projects-list'] });
            toast?.showSuccess?.('Project created successfully.');
          }}
        />
      )}

      {/* Edit Modal */}
      {editingProject && (
        <ProjectFormModal
          isOpen={Boolean(editingProject)}
          onClose={() => setEditingProject(null)}
          project={editingProject}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['projects-list'] });
            toast?.showSuccess?.('Project updated successfully.');
            setEditingProject(null);
          }}
        />
      )}

      {/* Delete Confirmation */}
      {deletingProject && (
        <ConfirmDialog
          isOpen={Boolean(deletingProject)}
          onClose={() => setDeletingProject(null)}
          onConfirm={handleDelete}
          title="Delete Project"
          message={`Are you sure you want to delete "${deletingProject.title}"? This project will be soft-deleted and removed from the public website showcase.`}
          confirmText={isDeleting ? 'Deleting...' : 'Delete Project'}
          variant="danger"
        />
      )}
    </div>
  );
};

export default ProjectsListPage;
