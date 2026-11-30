import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Calendar, User, ChevronRight, Newspaper } from 'lucide-react';
import { usePublicNews } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { CategoryBadge } from '../components/common/Badge.jsx';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Pagination from '../components/common/Pagination.jsx';

export const NewsListPage = () => {
  useDocumentTitle('News & Stories');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = usePublicNews({
    page,
    limit: 12,
    category: categoryFilter,
    search: debouncedSearch
  });

  const articles = Array.isArray(data?.data) ? data.data : [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleCategoryChange = (cat) => {
    setCategoryFilter(cat);
    setPage(1);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-navy-950 tracking-tight">
          News & Announcements
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Stay up to date with our community drives, impact highlights, upcoming fellowship gatherings, and press releases.
        </p>
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        {/* Search */}
        <div className="max-w-md w-full relative">
          <label htmlFor="news-search" className="sr-only">Search news articles</label>
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            id="news-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search news by title or content..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 shadow-xs"
          />
        </div>

        {/* Categories */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Events', 'Announcements', 'Service', 'Fellowship'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900 ${
                categoryFilter === cat
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : isError ? (
        <ErrorState
          message={error?.message || 'Unable to load news articles at this time.'}
          onRetry={refetch}
        />
      ) : articles.length === 0 ? (
        <EmptyState
          title="No articles found"
          message={
            debouncedSearch || categoryFilter !== 'All'
              ? 'No news articles match your filter criteria.'
              : 'No articles currently published.'
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => (
              <article
                key={article._id || article.slug}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                {article.featuredImageUrl ? (
                  <img
                    src={article.featuredImageUrl}
                    alt={article.title}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-48 bg-slate-100 flex items-center justify-center text-slate-400">
                    <Newspaper className="w-8 h-8 opacity-40" />
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CategoryBadge category={article.category} />
                      <span className="text-xs text-slate-500">
                        {new Date(article.publishedAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </span>
                    </div>

                    <h2 className="font-serif font-bold text-lg text-navy-950 line-clamp-2 mb-2">
                      {article.title}
                    </h2>

                    {Array.isArray(article.tags) && article.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {article.tags.slice(0, 3).map((tag, i) => (
                          <span
                            key={i}
                            className="text-[10px] uppercase font-semibold tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500 truncate max-w-[140px]">
                      By {article.authorName}
                    </span>
                    <Link
                      to={`/news/${article.slug}`}
                      className="text-xs font-semibold text-navy-900 hover:text-gold-600 inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Read Story</span>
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

export default NewsListPage;
