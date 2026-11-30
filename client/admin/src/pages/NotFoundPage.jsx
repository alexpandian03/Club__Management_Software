import React from 'react';
import { FileQuestion, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';

export const NotFoundPage = () => {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mb-4 shadow-sm" aria-hidden="true">
        <FileQuestion className="w-7 h-7" />
      </div>
      <h1 className="text-xl font-bold text-slate-900 tracking-tight">
        Page Not Found (404)
      </h1>
      <p className="text-xs text-slate-500 max-w-md mt-2 mb-6 leading-relaxed">
        The requested administrative route does not exist or may have been relocated.
      </p>
      <Link to="/admin/dashboard">
        <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Back to Dashboard
        </Button>
      </Link>
    </div>
  );
};

export default NotFoundPage;
