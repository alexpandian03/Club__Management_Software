import React from 'react';

export const CardSkeleton = ({ count = 3, className = '' }) => {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-pulse flex flex-col"
        >
          <div className="w-full h-48 bg-slate-200" />
          <div className="p-5 flex-1 flex flex-col space-y-3">
            <div className="w-1/3 h-4 bg-slate-200 rounded" />
            <div className="w-3/4 h-6 bg-slate-200 rounded" />
            <div className="w-full h-4 bg-slate-100 rounded" />
            <div className="w-5/6 h-4 bg-slate-100 rounded" />
            <div className="pt-4 mt-auto flex justify-between items-center">
              <div className="w-1/4 h-4 bg-slate-200 rounded" />
              <div className="w-1/4 h-8 bg-slate-200 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const DetailSkeleton = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-pulse py-8">
      <div className="w-full h-72 bg-slate-200 rounded-2xl" />
      <div className="w-1/4 h-5 bg-slate-200 rounded" />
      <div className="w-3/4 h-10 bg-slate-200 rounded" />
      <div className="space-y-3 pt-4">
        <div className="w-full h-4 bg-slate-100 rounded" />
        <div className="w-full h-4 bg-slate-100 rounded" />
        <div className="w-4/5 h-4 bg-slate-100 rounded" />
      </div>
    </div>
  );
};

export default CardSkeleton;
