import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ChevronRight, Users, Clock } from 'lucide-react';
import { usePublicProjects } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { StatusBadge, CategoryBadge } from '../components/common/Badge.jsx';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Pagination from '../components/common/Pagination.jsx';

export const ProjectsListPage = () => {
  useDocumentTitle('Community Projects');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = usePublicProjects({
    page,
    limit: 12,
    status: statusFilter
  });

  const projects = Array.isArray(data?.data) ? data.data : [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleStatusChange = (newStatus) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-navy-950 tracking-tight">
          Community Projects
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Discover our ongoing and completed community service initiatives, civic drives, and sustainable fellowship impact.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        {['All', 'Upcoming', 'Ongoing', 'Completed'].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => handleStatusChange(status)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900 ${
              statusFilter === status
                ? 'bg-navy-900 text-white font-semibold shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {status === 'All' ? 'All Projects' : status}
          </button>
        ))}
      </div>

      {/* Content States */}
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : isError ? (
        <ErrorState
          message={error?.message || 'Unable to load projects at this time.'}
          onRetry={refetch}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects found"
          message={
            statusFilter === 'All'
              ? 'No civic projects are currently scheduled.'
              : `No projects found matching the filter "${statusFilter}".`
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <article
                key={project._id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                {project.photos?.[0] ? (
                  <img
                    src={project.photos[0]}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-48 bg-slate-100 flex items-center justify-center text-slate-400">
                    <Award className="w-8 h-8 opacity-40" />
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CategoryBadge category={project.category} />
                      <StatusBadge status={project.status} />
                    </div>

                    <h2 className="font-serif font-bold text-lg text-navy-950 line-clamp-2 mb-2">
                      {project.title}
                    </h2>

                    {project.chairmanName && (
                      <p className="text-xs text-slate-500 mb-3">
                        Led by: <span className="font-medium text-slate-700">{project.chairmanName}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-4">
                      {project.beneficiaryCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 font-medium">
                          <Users className="w-3 h-3 text-slate-500" />
                          <span>{project.beneficiaryCount.toLocaleString('en-IN')} Beneficiaries</span>
                        </span>
                      )}
                      {project.manHours > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 font-medium">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{project.manHours} Hours</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {new Date(project.startDate).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </span>
                    <Link
                      to={`/projects/${project._id}`}
                      className="text-xs font-semibold text-navy-900 hover:text-gold-600 inline-flex items-center gap-1"
                    >
                      <span>View Story</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
};

export default ProjectsListPage;
