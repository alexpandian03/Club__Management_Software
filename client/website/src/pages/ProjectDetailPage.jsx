import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Award,
  ChevronLeft,
  Maximize2
} from 'lucide-react';
import { usePublicProject } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { StatusBadge, CategoryBadge } from '../components/common/Badge.jsx';
import SafeHtml from '../components/common/SafeHtml.jsx';
import Lightbox from '../components/common/Lightbox.jsx';
import { DetailSkeleton } from '../components/common/LoadingSkeleton.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export const ProjectDetailPage = () => {
  const { id } = useParams();
  const { data: project, isLoading, isError, error, refetch } = usePublicProject(id);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useDocumentTitle(project?.title || 'Project Details');

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <DetailSkeleton />
      </div>
    );
  }

  if (isError) {
    if (error?.status === 404 || error?.code === 'NOT_FOUND') {
      return <NotFoundPage />;
    }
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <ErrorState message={error?.message} onRetry={refetch} />
      </div>
    );
  }

  if (!project) return <NotFoundPage />;

  const photos = Array.isArray(project.photos) ? project.photos : [];
  const sponsors = Array.isArray(project.sponsors) ? project.sponsors : [];

  const handleOpenLightbox = (index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      {/* Back Link */}
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-950 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to All Projects</span>
        </Link>
      </div>

      {/* Hero Header */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={project.category} />
          <StatusBadge status={project.status} />
        </div>

        <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-navy-950 tracking-tight leading-tight">
          {project.title}
        </h1>

        {project.chairmanName && (
          <p className="text-sm text-slate-600">
            Project Leadership: <strong className="text-navy-950 font-semibold">{project.chairmanName}</strong>
          </p>
        )}
      </div>

      {/* Featured Photo or Placeholder */}
      {photos.length > 0 && (
        <div className="relative group overflow-hidden rounded-2xl border border-slate-200 shadow-md">
          <img
            src={photos[0]}
            alt={project.title}
            className="w-full h-80 sm:h-96 object-cover cursor-pointer transition-transform duration-300 group-hover:scale-102"
            onClick={() => handleOpenLightbox(0)}
            width="800"
            height="384"
          />
          <button
            type="button"
            onClick={() => handleOpenLightbox(0)}
            aria-label="View photo in lightbox"
            className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-medium backdrop-blur-xs transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Enlarge Photo</span>
          </button>
        </div>
      )}

      {/* Key Impact & Logistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-xl bg-white border border-slate-200 shadow-xs">
        {project.beneficiaryCount > 0 && (
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Beneficiaries</span>
            <div className="flex items-center gap-1.5 text-base sm:text-lg font-bold text-navy-950">
              <Users className="w-4 h-4 text-gold-500" />
              <span>{project.beneficiaryCount.toLocaleString('en-IN')}</span>
            </div>
          </div>
        )}

        {project.manHours > 0 && (
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Volunteer Hours</span>
            <div className="flex items-center gap-1.5 text-base sm:text-lg font-bold text-navy-950">
              <Clock className="w-4 h-4 text-gold-500" />
              <span>{project.manHours}</span>
            </div>
          </div>
        )}

        {project.startDate && (
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Timeline</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-800">
              <Calendar className="w-4 h-4 text-gold-500 shrink-0" />
              <span>
                {new Date(project.startDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>
        )}

        {project.venue && (
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-medium">Location</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-800">
              <MapPin className="w-4 h-4 text-gold-500 shrink-0" />
              <span className="truncate">{project.venue}</span>
            </div>
          </div>
        )}
      </div>

      {/* Sanitized Project Description */}
      {project.description && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
          <h2 className="font-serif font-bold text-xl text-navy-950">
            About This Initiative
          </h2>
          <SafeHtml html={project.description} />
        </section>
      )}

      {/* Photo Gallery (when > 1 photo) */}
      {photos.length > 1 && (
        <section className="space-y-4">
          <h2 className="font-serif font-bold text-xl text-navy-950">
            Project Gallery
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {photos.map((photoUrl, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleOpenLightbox(index)}
                aria-label={`Open gallery image ${index + 1}`}
                className="relative group overflow-hidden rounded-xl border border-slate-200 aspect-video focus:outline-none focus:ring-2 focus:ring-navy-900"
              >
                <img
                  src={photoUrl}
                  alt={`Project Gallery Photo ${index + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  width="300"
                  height="168"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                  <Maximize2 className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Sponsors Recognition */}
      {sponsors.length > 0 && (
        <section className="bg-slate-50 rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <h2 className="font-serif font-bold text-xl text-navy-950">
            Project Partners & Sponsors
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {sponsors.map((sponsor, index) => (
              <div
                key={index}
                className="flex items-center gap-4 p-4 rounded-xl bg-white border border-slate-200 shadow-xs"
              >
                {sponsor.logoUrl ? (
                  <img
                    src={sponsor.logoUrl}
                    alt={sponsor.name}
                    className="w-12 h-12 object-contain rounded"
                    width="48"
                    height="48"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-slate-100 flex items-center justify-center text-slate-400 font-bold">
                    <Award className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{sponsor.name}</h3>
                  {sponsor.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{sponsor.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Component */}
      <Lightbox
        isOpen={lightboxOpen}
        photos={photos}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </article>
  );
};

export default ProjectDetailPage;
