import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ExternalLink, Maximize2 } from 'lucide-react';
import { usePublicPage } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import SafeHtml from '../components/common/SafeHtml.jsx';
import Lightbox from '../components/common/Lightbox.jsx';
import { DetailSkeleton } from '../components/common/LoadingSkeleton.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import { isValidExternalUrl } from '../utils/urlValidator.js';

export const DynamicPage = () => {
  const { slug } = useParams();
  const { data: page, isLoading, isError, error, refetch } = usePublicPage(slug);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useDocumentTitle(page?.seo?.metaTitle || page?.title || 'Page');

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

  if (!page) return <NotFoundPage />;

  const gallery = Array.isArray(page.gallery) ? page.gallery : [];
  const buttons = Array.isArray(page.buttons)
    ? page.buttons.filter((b) => b && b.label && isValidExternalUrl(b.url))
    : [];

  const handleOpenLightbox = (index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      {/* Hero Image if present */}
      {page.heroImageUrl && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-md">
          <img
            src={page.heroImageUrl}
            alt={page.title}
            className="w-full h-80 sm:h-96 object-cover"
            width="800"
            height="384"
          />
        </div>
      )}

      {/* Header */}
      <div className="space-y-4">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-navy-950 tracking-tight leading-tight">
          {page.title}
        </h1>
        {page.seo?.metaDescription && (
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-light">
            {page.seo.metaDescription}
          </p>
        )}
      </div>

      {/* Action Buttons if present */}
      {buttons.length > 0 && (
        <div className="flex flex-wrap gap-3 pt-2">
          {buttons.map((btn, index) => (
            <a
              key={index}
              href={btn.url}
              target={btn.url.startsWith('mailto:') ? '_self' : '_blank'}
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 transition-colors shadow-xs focus:outline-none focus:ring-2 focus:ring-navy-900"
            >
              <span>{btn.label}</span>
              {!btn.url.startsWith('mailto:') && <ExternalLink className="w-4 h-4 text-gold-500" />}
            </a>
          ))}
        </div>
      )}

      {/* Rich Content via SafeHtml */}
      {page.contentHtml && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
          <SafeHtml html={page.contentHtml} />
        </div>
      )}

      {/* Photo Gallery */}
      {gallery.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif font-bold text-xl text-navy-950">
            Photo Gallery
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {gallery.map((photoUrl, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleOpenLightbox(index)}
                aria-label={`Open page image ${index + 1}`}
                className="relative group overflow-hidden rounded-xl border border-slate-200 aspect-video focus:outline-none focus:ring-2 focus:ring-navy-900"
              >
                <img
                  src={photoUrl}
                  alt={`${page.title} Gallery Photo ${index + 1}`}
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

      {/* Lightbox for gallery */}
      <Lightbox
        isOpen={lightboxOpen}
        photos={gallery}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </article>
  );
};

export default DynamicPage;
