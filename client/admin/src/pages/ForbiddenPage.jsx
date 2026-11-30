import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';

export const ForbiddenPage = ({ requiredPermission }) => {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in">
      <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mb-4 shadow-sm" aria-hidden="true">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <h1 className="text-xl font-bold text-slate-900 tracking-tight">
        Access Denied (403)
      </h1>
      <p className="text-xs text-slate-500 max-w-md mt-2 mb-2 leading-relaxed">
        Your assigned administrative role does not hold the permissions required to access this resource.
      </p>
      {requiredPermission && (
        <p className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2.5 py-1 rounded border border-slate-200 mb-6">
          Required permission: {requiredPermission}
        </p>
      )}
      <Link to="/admin/dashboard">
        <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Back to Dashboard
        </Button>
      </Link>
    </div>
  );
};

export default ForbiddenPage;
