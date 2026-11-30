import React from 'react';

/**
 * Compact Select Component per DESIGN.md Section 3.4
 */
export const Select = React.forwardRef(({
  id,
  options = [],
  error,
  children,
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

  const baseClasses = `
    block w-full h-9 pl-3 pr-8 py-1.5 text-xs text-slate-900 bg-white
    border rounded-lg transition-colors
    focus:outline-none focus:ring-2 focus:ring-offset-0
    disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed
  `;

  const borderClasses = error
    ? 'border-red-500 focus:border-red-600 focus:ring-red-200'
    : 'border-slate-300 focus:border-[#0F766E] focus:ring-[#0F766E]/20';

  return (
    <select
      ref={ref}
      id={id}
      disabled={disabled}
      required={required}
      aria-invalid={Boolean(error)}
      aria-describedby={describedBy}
      className={`${baseClasses} ${borderClasses} ${className}`}
      {...props}
    >
      {options.length > 0
        ? options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))
        : children}
    </select>
  );
});

Select.displayName = 'Select';
export default Select;
