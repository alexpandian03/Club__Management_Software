import React from 'react';
import { Inbox, Search } from 'lucide-react';
import Button from './Button.jsx';

/**
 * High-Density Data Table per DESIGN.md Section 3.1 & 3.7
 * Supports columns configuration, row rendering, skeleton loading state,
 * instructional empty state, and distinct search/filter no-results state.
 */
export const DataTable = ({
  columns = [],
  data = [],
  isLoading = false,
  emptyMessage = 'No records found',
  emptySubtext = 'Try adjusting your search filters or add a new record.',
  emptyAction = null,
  isFiltered = false,
  noResultsMessage = 'No matching records found',
  noResultsSubtext = 'No results match your search keywords or active filters.',
  onClearFilters = null,
  keyField = '_id',
  onRowClick = null,
  rowClassName = null,
  className = ''
}) => {
  return (
    <div className={`w-full overflow-hidden border border-slate-300/90 rounded-xl bg-white shadow-xs ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse" role="table">
          <caption className="sr-only">Administrative data table</caption>
          <thead>
            <tr className="h-10 bg-emerald-50/80 border-b border-slate-200">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  scope="col"
                  className={`px-4 py-2 text-[11px] font-semibold tracking-wider uppercase text-emerald-950/75 select-none ${col.headerClassName || ''} ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}`}
                  style={col.width ? { width: col.width } : undefined}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {isLoading ? (
              // Skeleton shimmer rows per DESIGN.md Section 3.7
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="h-10 animate-pulse">
                  {columns.map((col, cIdx) => (
                    <td key={`sk-cell-${cIdx}`} className="px-3 py-2">
                      <div
                        className="h-3.5 bg-slate-200 rounded"
                        style={{ width: `${Math.floor(40 + ((rIdx + cIdx) % 5) * 12)}%` }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              // Empty State per DESIGN.md Section 3.7 & Task 13B
              <tr>
                <td colSpan={columns.length} className="py-12 px-4 text-center">
                  <div className="flex flex-col items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3" aria-hidden="true">
                      {isFiltered ? <Search className="w-6 h-6" /> : <Inbox className="w-6 h-6" />}
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {isFiltered ? noResultsMessage : emptyMessage}
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4 leading-relaxed">
                      {isFiltered ? noResultsSubtext : emptySubtext}
                    </p>
                    {isFiltered && onClearFilters ? (
                      <Button variant="secondary" size="sm" onClick={onClearFilters}>
                        Clear filters
                      </Button>
                    ) : (
                      emptyAction && <div>{emptyAction}</div>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              // Normal rows
              data.map((row, rIdx) => (
                <tr
                  key={row[keyField] || rIdx}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`h-10 text-xs transition-colors hover:bg-emerald-50/40 ${onRowClick ? 'cursor-pointer' : ''} ${typeof rowClassName === 'function' ? rowClassName(row, rIdx) : (rowClassName || '')}`}
                >
                  {columns.map((col, cIdx) => {
                    const prop = col.accessor || col.key;
                    const value = prop
                      ? typeof prop === 'function'
                        ? prop(row)
                        : row[prop]
                      : null;

                    return (
                      <td
                        key={`cell-${cIdx}`}
                        className={`px-3 py-1.5 text-slate-800 ${col.cellClassName || ''} ${col.align === 'right' ? 'text-right font-mono' : col.align === 'center' ? 'text-center' : 'text-left'}`}
                      >
                        {col.render ? col.render(value, row) : (value ?? '-')}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataTable;
