import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  User,
  Users,
  Timer,
  Globe,
  Edit2,
  Trash2,
  FileText,
  DollarSign,
  BookOpen
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import ErrorState from '../../components/common/ErrorState.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import SafeHtml from '../../components/common/SafeHtml.jsx';
import ProjectFormModal from './ProjectFormModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDerivedCurrency, formatDate } from '../../utils/formatters.js';

export const ProjectDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const hasAccountsRead = hasPermission('accounts:read');

  // Fetch project details
  const {
    data: project,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['project-detail', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${id}`);
      return res.data?.data;
    }
  });

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/projects/${id}`);
      toast?.showSuccess?.('Project deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['projects-list'] });
      navigate('/admin/projects');
    } catch (err) {
      toast?.showError?.(err.message || 'Failed to delete project.');
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  if (isLoading) return <LoadingScreen message="Loading project details..." />;
  if (error || !project) {
    return (
      <div className="p-6">
        <ErrorState
          title="Project Not Found"
          message={error?.message || 'Unable to retrieve project details.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  const chairmanName =
    project.chairmanId && typeof project.chairmanId === 'object'
      ? `${project.chairmanId.firstName || ''} ${project.chairmanId.lastName || ''}`.trim()
      : 'Unassigned';

  const hasFinances = hasAccountsRead && project.actualIncome !== undefined;

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-6xl mx-auto">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/admin/projects')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </button>

        <div className="flex items-center gap-2">
          {project.canEdit && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
              icon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Edit Project
            </Button>
          )}

          {project.canDelete && (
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
                {project.category || 'General Initiative'}
              </span>
              <StatusBadge status={project.status || 'Upcoming'} />
              {project.isApprovedForWebsite ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Globe className="w-3 h-3" /> Public on Website
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Internal / Not public
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{project.title}</h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
              <span className="inline-flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Chairman: <strong className="text-slate-800 font-semibold">{chairmanName}</strong>
              </span>

              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Venue: <strong className="text-slate-800 font-semibold">{project.venue}</strong>
              </span>

              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(project.startDate)} – {formatDate(project.endDate)}
              </span>

              {project.startTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {project.startTime} {project.endTime ? `– ${project.endTime}` : ''}
                </span>
              )}
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-slate-500 text-xs font-medium mb-1">
                <Users className="w-3.5 h-3.5" /> Beneficiaries
              </div>
              <p className="text-xl font-bold text-slate-900">{project.beneficiaryCount || 0}</p>
            </div>

            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-slate-500 text-xs font-medium mb-1">
                <Timer className="w-3.5 h-3.5" /> Man-Hours
              </div>
              <p className="text-xl font-bold text-slate-900">{project.manHours || 0}</p>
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
            Overview & Content
          </button>

          {hasFinances && (
            <button
              type="button"
              onClick={() => setActiveTab('finances')}
              className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === 'finances'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Finances & Accounts
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'activity'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Activity & Remarks
          </button>
        </div>
      </div>

      {/* Tab 1: Overview & Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Narrative */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Project Narrative</h3>
            <div className="pt-1">
              <SafeHtml html={project.description} />
            </div>
          </div>

          {/* Sponsors */}
          {Array.isArray(project.sponsors) && project.sponsors.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Sponsors & Institutional Partners ({project.sponsors.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {project.sponsors.map((s, index) => (
                  <div
                    key={index}
                    className="p-3 border border-slate-200 rounded-lg bg-slate-50 flex items-center gap-3"
                  >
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
            </div>
          )}

          {/* Photo Gallery */}
          {Array.isArray(project.photos) && project.photos.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Photo Gallery ({project.photos.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {project.photos.map((photo, index) => (
                  <a
                    key={index}
                    href={photo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100 block relative"
                  >
                    <img
                      src={photo}
                      alt={`Project photo ${index + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Document Attachments */}
          {Array.isArray(project.documents) && project.documents.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Attached Documents ({project.documents.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {project.documents.map((doc, index) => {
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

      {/* Tab 2: Finances & Accounts */}
      {activeTab === 'finances' && hasFinances && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Income Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-none space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold uppercase">
                <span>Fundraising / Income</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Actual Income:</span>
                  <span className="text-lg font-bold text-emerald-700">
                    {formatCurrency(project.actualIncome || 0)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs text-slate-500">
                  <span>Budgeted Target:</span>
                  <span>{formatCurrency(project.budgetedIncome || 0)}</span>
                </div>
              </div>
            </div>

            {/* Expenses Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-none space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold uppercase">
                <span>Expenditure</span>
                <DollarSign className="w-4 h-4 text-red-600" />
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Actual Expenses:</span>
                  <span className="text-lg font-bold text-red-700">
                    {formatCurrency(project.actualExpense || 0)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-xs text-slate-500">
                  <span>Planned Budget:</span>
                  <span>{formatCurrency(project.budgetedExpense || 0)}</span>
                </div>
              </div>
            </div>

            {/* Net Balance Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-none space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold uppercase">
                <span>Project Net Balance</span>
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Net Surplus / (Deficit):</span>
                  <span
                    className={`text-lg font-bold ${
                      (project.actualIncome || 0) - (project.actualExpense || 0) >= 0
                        ? 'text-slate-900'
                        : 'text-red-700'
                    }`}
                  >
                    {formatDerivedCurrency((project.actualIncome || 0) - (project.actualExpense || 0))}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Calculated dynamically from general ledger transactions net of reversals.
                </p>
              </div>
            </div>
          </div>

          {/* View Transactions Link */}
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/admin/accounts?relatedProjectId=${project._id}`)}
              icon={<BookOpen className="w-4 h-4" />}
            >
              View transactions
            </Button>
          </div>
        </div>
      )}

      {/* Tab 3: Activity & Remarks */}
      {activeTab === 'activity' && (
        <div className="space-y-6">
          {project.remarks && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-2">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Internal Administrative Remarks (Private)
              </h3>
              <p className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 p-4 rounded-lg border border-slate-200">
                {project.remarks}
              </p>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-none space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Audit Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <div>
                <span className="text-slate-400 block mb-0.5">Created Date</span>
                <span className="font-medium text-slate-800">{formatDate(project.createdAt)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Last Updated</span>
                <span className="font-medium text-slate-800">{formatDate(project.updatedAt)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && (
        <ProjectFormModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          project={project}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['projects-list'] });
            toast?.showSuccess?.('Project updated successfully.');
          }}
        />
      )}

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete Community Project"
        message={`Are you sure you want to soft-delete "${project.title}"? This initiative will be removed from lists and public displays. Financial ledger transactions will remain intact.`}
        confirmText={isDeleting ? 'Deleting...' : 'Delete Project'}
        variant="danger"
      />
    </div>
  );
};

export default ProjectDetailPage;
