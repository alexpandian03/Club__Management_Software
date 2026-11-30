import React from 'react';

/**
 * Accessible FormField Wrapper per DESIGN.md Section 3.4
 * Binds label, mandatory asterisk (*), optional helper text, and error message.
 */
export const FormField = ({
  id,
  label,
  required = false,
  error,
  helperText,
  className = '',
  children
}) => {
  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-slate-700 mb-1 select-none"
        >
          {label}
          {required && (
            <span className="text-red-500 ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      {children}

      {error ? (
        <p id={id ? `${id}-error` : undefined} className="text-[11px] text-red-600 font-medium mt-1">
          {error}
        </p>
      ) : helperText ? (
        <p id={id ? `${id}-helper` : undefined} className="text-[11px] text-slate-500 mt-1">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export default FormField;
