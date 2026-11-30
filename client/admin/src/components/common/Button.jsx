import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Reusable Button Component per DESIGN.md
 * Variants: primary (Heritage Navy), secondary (White border), danger (Crimson), ghost
 * Includes loading spinner, keyboard accessibility, and focus rings.
 */
export const Button = React.forwardRef(({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className = '',
  leftIcon = null,
  rightIcon = null,
  icon: IconProp = null,
  ...props
}, ref) => {
  const baseClasses = 'inline-flex items-center justify-center font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none min-h-[36px] sm:min-h-0 whitespace-nowrap';

  const sizeClasses = {
    sm: 'h-8 px-3 text-xs rounded-lg',
    md: 'h-9 px-3.5 text-xs font-semibold rounded-lg',
    lg: 'h-10 px-4 text-sm font-semibold rounded-lg'
  };

  const variantClasses = {
    primary: 'bg-emerald-700 text-white hover:bg-emerald-600 focus:ring-emerald-700 border border-transparent shadow-xs',
    secondary: 'bg-white text-emerald-900 hover:bg-emerald-50 hover:text-emerald-950 border border-slate-300 focus:ring-emerald-600',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-600 border border-transparent',
    ghost: 'bg-transparent text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 focus:ring-emerald-600',
    link: 'bg-transparent text-emerald-700 underline hover:text-emerald-900 p-0 h-auto min-h-0 font-medium focus:ring-emerald-600'
  };

  const isDisabled = disabled || isLoading;

  const renderIcon = () => {
    if (isLoading) {
      return <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" aria-hidden="true" />;
    }
    const targetIcon = leftIcon || IconProp;
    if (!targetIcon) return null;
    if (React.isValidElement(targetIcon)) {
      return <span className="mr-1.5 shrink-0" aria-hidden="true">{targetIcon}</span>;
    }
    const IconComponent = targetIcon;
    return <IconComponent className="w-4 h-4 mr-1.5 shrink-0" aria-hidden="true" />;
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.primary} ${className}`}
      {...props}
    >
      {renderIcon()}
      {children && <span>{children}</span>}
      {!isLoading && rightIcon ? (
        <span className="ml-1.5 shrink-0" aria-hidden="true">{rightIcon}</span>
      ) : null}
    </button>
  );
});

Button.displayName = 'Button';
export default Button;
