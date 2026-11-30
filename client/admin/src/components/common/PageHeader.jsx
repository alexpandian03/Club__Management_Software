import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const PageHeader = ({
  title,
  subtitle,
  description,
  breadcrumbs = [],
  actions = null,
  action = null,
  className = ''
}) => {
  const headerActions = actions || action;
  const subtext = subtitle || description;

  return (
    <div className={`mb-5 ${className}`}>
      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex items-center space-x-1.5 text-xs text-slate-500">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={crumb.label || idx} className="flex items-center">
                  {idx > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 mx-1 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                  {isLast || !crumb.path ? (
                    <span className="font-medium text-slate-800" aria-current={isLast ? 'page' : undefined}>
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      to={crumb.path}
                      className="hover:text-emerald-700 transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      {/* Main Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-semibold text-emerald-950 tracking-tight">
            {title}
          </h1>
          {subtext && (
            <p className="text-xs text-slate-500 mt-1">{subtext}</p>
          )}
        </div>
        {headerActions && (
          <div className="flex items-center gap-2.5 shrink-0">
            {headerActions}
          </div>
        )}
      </div>
    </div>
  );
};

export default PageHeader;
