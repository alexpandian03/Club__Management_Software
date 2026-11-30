import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from './Button.jsx';
import Select from './Select.jsx';

export const Pagination = ({
  page: propPage,
  currentPage,
  limit: propLimit,
  pageSize,
  total: propTotal,
  totalItems,
  totalRecords,
  totalPages: propTotalPages,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemLabel = 'members'
}) => {
  const page = propPage ?? currentPage ?? 1;
  const limit = propLimit ?? pageSize ?? 25;
  const total = propTotal ?? totalItems ?? totalRecords ?? 0;

  const totalPages = propTotalPages ?? Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  // Requirement 1: Show Previous, Next, and "Page X of Y" controls ONLY when there is more than 1 page.
  // With a single page show nothing (if 0 items), or at most a small grey "N members" count text.
  if (totalPages <= 1) {
    if (total <= 0) return null;
    const label = total === 1 ? itemLabel.replace(/s$/, '') : itemLabel;
    return (
      <div className="py-2.5 bg-white border-t border-slate-200 px-4 flex items-center justify-between text-xs text-slate-500 select-none">
        <span>{total} {label}</span>
      </div>
    );
  }

  return (
    <div className="py-2.5 bg-white border-t border-slate-200 px-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-600 select-none">
      <div className="flex items-center gap-3">
        <span className="whitespace-nowrap">
          Showing <span className="font-semibold text-slate-900">{startRecord}</span> to{' '}
          <span className="font-semibold text-slate-900">{endRecord}</span> of{' '}
          <span className="font-semibold text-slate-900">{total}</span>
        </span>
        {onLimitChange && (
          <div className="flex items-center gap-1.5 ml-2">
            <span className="text-slate-500 text-[11px] whitespace-nowrap">Rows:</span>
            <Select
              id="pagination-limit"
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="w-16 h-7 text-xs py-0 px-2"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange?.(page - 1)}
          aria-label="Previous page"
          className="whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-4 h-4 mr-1 shrink-0" />
          <span className="whitespace-nowrap">Previous</span>
        </Button>
        <span className="px-2 text-slate-700 font-medium text-xs whitespace-nowrap">
          Page {page} of {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange?.(page + 1)}
          aria-label="Next page"
          className="whitespace-nowrap shrink-0"
        >
          <span className="whitespace-nowrap">Next</span>
          <ChevronRight className="w-4 h-4 ml-1 shrink-0" />
        </Button>
      </div>
    </div>
  );
};

export default Pagination;
