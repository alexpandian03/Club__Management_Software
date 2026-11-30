import React from 'react';
import { Loader2, Shield } from 'lucide-react';

export const LoadingScreen = ({ message = 'Loading administrative workspace...' }) => {
  return (
    <div
      className="fixed inset-0 bg-navy-950 flex flex-col items-center justify-center p-4 z-50 text-white select-none animate-in fade-in duration-200"
      role="alert"
      aria-busy="true"
    >
      <div className="w-14 h-14 rounded-2xl bg-navy-900 border border-navy-800 flex items-center justify-center mb-4 shadow-xl">
        <Shield className="w-7 h-7 text-gold-500" />
      </div>
      <div className="flex items-center gap-2 mb-2">
        <Loader2 className="w-4 h-4 text-gold-500 animate-spin" />
        <h1 className="text-sm font-semibold tracking-wide text-slate-200 uppercase">
          Club Management Platform
        </h1>
      </div>
      <p className="text-xs text-slate-400 font-normal">{message}</p>
    </div>
  );
};

export default LoadingScreen;
