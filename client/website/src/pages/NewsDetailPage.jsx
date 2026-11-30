import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, User, ChevronLeft, Tag } from 'lucide-react';
import { usePublicArticle } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { CategoryBadge } from '../components/common/Badge.jsx';
import SafeHtml from '../components/common/SafeHtml.jsx';
import { DetailSkeleton } from '../components/common/LoadingSkeleton.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export const NewsDetailPage = () => {
  const { slug } = useParams();
  const { data: article, isLoading, isError, error, refetch } = usePublicArticle(slug);

  useDocumentTitle(article?.title || 'Article');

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

  if (!article) return <NotFoundPage />;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Back Link */}
      <div>
        <Link
          to="/news"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-950 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to All News</span>
        </Link>
      </div>

      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <CategoryBadge category={article.category} />
        </div>

        <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-navy-950 tracking-tight leading-tight">
          {article.title}
        </h1>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-500 pt-2 border-b border-slate-200 pb-6">
          <div className="flex items-center gap-1.5">
            <User className="w-4 h-4 text-gold-500" />
            <span>By <strong className="text-slate-800 font-semibold">{article.authorName}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-gold-500" />
            <span>
              {new Date(article.publishedAt).toLocaleDateString('en-IN', {
                dateStyle: 'long'
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Featured Image */}
      {article.featuredImageUrl && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-md">
          <img
            src={article.featuredImageUrl}
            alt={article.title}
            className="w-full h-80 sm:h-96 object-cover"
            width="800"
            height="384"
          />
        </div>
      )}

      {/* Body Copy via SafeHtml */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
        <SafeHtml html={article.contentHtml} />
      </div>

      {/* Tags if any */}
      {Array.isArray(article.tags) && article.tags.length > 0 && (
        <div className="pt-4 border-t border-slate-200 flex items-center gap-2 flex-wrap">
          <Tag className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-600">Tags:</span>
          {article.tags.map((tag, i) => (
            <span
              key={i}
              className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
};

export default NewsDetailPage;
