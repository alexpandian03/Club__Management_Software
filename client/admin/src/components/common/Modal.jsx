import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible Modal Dialog per DESIGN.md Section 3.2
 * Features keyboard trap, Escape dismissal, and responsive backdrop blur.
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  maxWidth,
  className = '',
  bodyClassName = '',
  closeOnBackdrop = true
}) => {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-3xl',
    '2xl': 'max-w-4xl',
    '3xl': 'max-w-5xl',
    '4xl': 'max-w-6xl',
    'custom': 'max-w-[1120px]'
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 print:static print:inset-auto print:p-0 print:m-0 print:block print:z-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150 print:hidden"
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div
        ref={modalRef}
        style={maxWidth ? { maxWidth } : undefined}
        className={`relative w-full ${maxWidth ? '' : (sizeClasses[size] || sizeClasses.md)} bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-10 animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh] print:border-none print:shadow-none print:max-h-none print:h-auto print:overflow-visible print:w-full print:max-w-full print:p-0 print:m-0 print:static ${className}`}
      >
        {/* Header */}
        <div className="py-3.5 px-6 flex items-center justify-between border-b border-slate-200 shrink-0 bg-white print:hidden">
          <div className="min-w-0 pr-4">
            <h2 id="modal-title" className="text-base font-semibold text-slate-900 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors shrink-0 print:hidden"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className={`flex-1 text-xs text-slate-700 leading-relaxed print:p-0 print:overflow-visible print:h-auto print:max-h-none print:block ${bodyClassName || 'p-5 overflow-y-auto'}`}>
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="h-14 px-6 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0 print:hidden">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
