import React from 'react';

/**
 * High-Density Compact Text Input per DESIGN.md Section 3.4
 */
export const Input = React.forwardRef(({
  id,
  type = 'text',
  error,
  prefix,
  suffix,
  className = '',
  disabled = false,
  required = false,
  'aria-describedby': ariaDescribedBy,
  ...props
}, ref) => {
  const errorId = id ? `${id}-error` : undefined;
  const describedBy = error && errorId
    ? (ariaDescribedBy ? `${errorId} ${ariaDescribedBy}` : errorId)
    : ariaDescribedBy;

  const baseInputClasses = `
    block w-full h-9 px-3 py-1.5 text-xs text-slate-900 bg-white
    border rounded-lg transition-colors
    placeholder:text-slate-400
    focus:outline-none focus:ring-2 focus:ring-offset-0
    disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed
  `;

  const borderClasses = error
    ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/20';

  const paddingLeft = prefix ? 'pl-8' : '';
  const paddingRight = suffix ? 'pr-8' : '';

  return (
    <div className="relative w-full">
      {prefix && (
        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-xs text-slate-500 font-medium">
          {prefix}
        </div>
      )}
      <input
        ref={ref}
        id={id}
        type={type}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${baseInputClasses} ${borderClasses} ${paddingLeft} ${paddingRight} ${className}`}
        {...props}
      />
      {suffix && (
        <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-xs text-slate-500">
          {suffix}
        </div>
      )}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;
