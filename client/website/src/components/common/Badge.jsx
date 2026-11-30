import React from 'react';

export const StatusBadge = ({ status }) => {
  let colorStyles = 'bg-slate-100 text-slate-700 border-slate-200';

  switch (status) {
    case 'Upcoming':
      colorStyles = 'bg-blue-50 text-blue-700 border-blue-200';
      break;
    case 'Ongoing':
      colorStyles = 'bg-amber-50 text-amber-800 border-amber-200';
      break;
    case 'Completed':
      colorStyles = 'bg-emerald-50 text-emerald-800 border-emerald-200';
      break;
    case 'Published':
      colorStyles = 'bg-emerald-50 text-emerald-800 border-emerald-200';
      break;
    case 'Regular':
    case 'Board':
    case 'AGM':
    case 'Fellowship':
    case 'Committee':
      colorStyles = 'bg-navy-50 text-navy-900 border-navy-200';
      break;
    default:
      colorStyles = 'bg-slate-100 text-slate-700 border-slate-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colorStyles}`}
    >
      {status}
    </span>
  );
};

export const CategoryBadge = ({ category }) => {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gold-100 text-gold-600 border border-gold-500/20">
      {category}
    </span>
  );
};

export default StatusBadge;
