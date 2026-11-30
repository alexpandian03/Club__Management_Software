import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export const NotFoundPage = () => {
  useDocumentTitle('Page Not Found');

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 text-slate-500 font-serif font-bold text-2xl">
        404
      </div>
      <h1 className="font-serif font-bold text-3xl sm:text-4xl text-navy-950 tracking-tight">
        Page Not Found
      </h1>
      <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
        The page or resource you are looking for does not exist, has been archived, or is currently unavailable.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 transition-colors shadow-xs focus:outline-none focus:ring-2 focus:ring-navy-900"
        >
          <Home className="w-4 h-4 text-gold-500" />
          <span>Return to Homepage</span>
        </Link>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    </div>
  );
};

export default NotFoundPage;
