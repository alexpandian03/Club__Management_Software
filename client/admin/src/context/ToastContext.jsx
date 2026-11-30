import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(({ type = 'info', message, title, duration }) => {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Default duration: 4s for success/info, manual dismiss (0) for error
    const autoDismissMs = duration !== undefined
      ? duration
      : (type === 'error' ? 0 : 4000);

    const newToast = { id, type, message, title };

    setToasts((prev) => [...prev, newToast]);

    if (autoDismissMs > 0) {
      setTimeout(() => {
        removeToast(id);
      }, autoDismissMs);
    }

    return id;
  }, [removeToast]);

  const showSuccess = useCallback((message, title = 'Success') => {
    return showToast({ type: 'success', message, title });
  }, [showToast]);

  const showError = useCallback((message, title = 'Error') => {
    return showToast({ type: 'error', message, title });
  }, [showToast]);

  const showWarning = useCallback((message, title = 'Warning') => {
    return showToast({ type: 'warning', message, title });
  }, [showToast]);

  const showInfo = useCallback((message, title = 'Notice') => {
    return showToast({ type: 'info', message, title });
  }, [showToast]);

  const value = {
    showToast,
    addToast: showToast,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    success: showSuccess,
    error: showError,
    warning: showWarning,
    info: showInfo,
    removeToast
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast Container per DESIGN.md Section 3.6 */}
      <div
        className="toast-container fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-[360px] w-full pointer-events-none"
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((toast) => {
          let borderClass = 'border-l-4 border-l-slate-500 border-slate-200';
          let icon = <Info className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />;
          let bgClass = 'bg-white';

          if (toast.type === 'success') {
            borderClass = 'border-l-4 border-l-green-600 border-slate-200';
            icon = <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />;
          } else if (toast.type === 'error') {
            borderClass = 'border-l-4 border-l-red-600 border-slate-200';
            icon = <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />;
          } else if (toast.type === 'warning') {
            borderClass = 'border-l-4 border-l-amber-500 border-slate-200';
            icon = <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />;
          }

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto w-full p-3.5 rounded-lg border shadow-lg ${bgClass} ${borderClass} flex items-start gap-3 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2`}
            >
              {icon}
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className="text-xs font-semibold text-slate-900 leading-snug">
                    {toast.title}
                  </p>
                )}
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed break-words">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 p-1 -mr-1 -mt-1 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
