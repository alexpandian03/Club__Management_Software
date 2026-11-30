import React from 'react';
import { Sparkles, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader.jsx';
import Button from '../components/common/Button.jsx';

export const PlaceholderPage = ({ title = 'Operational Module' }) => {
  return (
    <div>
      <PageHeader
        title={title}
        breadcrumbs={[
          { label: 'Admin', path: '/admin/dashboard' },
          { label: title }
        ]}
      />
      <div className="border border-slate-200 rounded-xl bg-white p-12 text-center shadow-none">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center mx-auto mb-3" aria-hidden="true">
          <Sparkles className="w-6 h-6 text-slate-600" />
        </div>
        <h2 className="text-base font-bold text-slate-800">
          {title} Module
        </h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-6 leading-relaxed">
          This administrative screen is scheduled for implementation in upcoming slices.
        </p>
        <Link to="/admin/dashboard">
          <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Back to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default PlaceholderPage;
