import React from 'react';

/**
 * Semantic Status Badge Component per DESIGN.md Section 3.5
 * Strictly adheres to defined color pairs, contrast ratios, and screen-reader accessibility.
 */
export const StatusBadge = ({ status, className = '' }) => {
  const normalized = (status || '').toLowerCase().trim();

  let styles = 'bg-slate-100 text-slate-700 border-slate-300';

  switch (normalized) {
    case 'active':
    case 'published':
    case 'public':
    case 'credit':
    case 'income':
      styles = 'bg-[#CCFBF1] text-[#134E4A] border-[#5EEAD4]';
      break;
    case 'partial':
    case 'warning':
    case 'due':
      styles = 'bg-amber-50 text-amber-700 border-amber-200';
      break;
    case 'pending':
    case 'inactive':
    case 'deactivated':
    case 'draft':
    case 'private':
    case 'hidden':
    case 'archived':
    case 'internal':
    case 'new':
      styles = 'bg-slate-100 text-slate-700 border-slate-200';
      break;
    case 'expired':
    case 'overdue':
    case 'reversed':
    case 'reversal':
    case 'danger':
    case 'lockout':
    case 'expense':
      styles = 'bg-red-50 text-red-700 border-red-200';
      break;
    default:
      styles = 'bg-slate-100 text-slate-700 border-slate-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border leading-tight select-none ${styles} ${className}`}
    >
      <span className="sr-only">Status: </span>
      {status || 'Unknown'}
    </span>
  );
};

export default StatusBadge;
