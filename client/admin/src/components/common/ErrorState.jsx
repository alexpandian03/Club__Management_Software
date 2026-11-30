import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button.jsx';
import { getHumanErrorMessage } from '../../utils/errorMapping.js';

export const ErrorState = ({
  title = 'Unable to load data',
  message,
  error = null,
  onRetry = null,
  isRetrying = false,
  className = ''
}) => {
  const { humanMessage, code } = getHumanErrorMessage(error || message);

  return (
    <div
      className={`border border-slate-200 rounded-xl bg-white p-8 text-center shadow-none ${className}`}
      role="alert"
    >
      <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3" aria-hidden="true">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
        {humanMessage}
      </p>
      {code && (
        <p className="text-[11px] text-slate-400 font-mono mt-1 mb-4">
          Code: {code}
        </p>
      )}
      {onRetry && (
        <div className={code ? '' : 'mt-4'}>
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            isLoading={isRetrying}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Try Again
          </Button>
        </div>
      )}
    </div>
  );
};

export default ErrorState;
