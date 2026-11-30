import React from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { SIDEBAR_GROUPS } from './sidebarConfig.js';
import ErrorState from '../common/ErrorState.jsx';
import { useEnquiryCounts } from '../../hooks/useEnquiryCounts.js';

export const Sidebar = ({ isOpen, onClose }) => {
  const { hasPermission, hasAnyPermission, sessionError, retrySession } = useAuth();
  const { newCount, canReadEnquiries, shouldPulse, pulseKey } = useEnquiryCounts();

  const enquiryCountLabel = `${newCount} new ${newCount === 1 ? 'enquiry' : 'enquiries'}`;

  if (sessionError) {
    return (
      <aside className="w-60 shrink-0 h-screen sticky top-0 border-r border-emerald-800 bg-emerald-900 p-4 flex flex-col items-center justify-center text-center" role="alert">
        <ErrorState
          title="Session Error"
          message={sessionError}
          onRetry={retrySession}
          className="bg-white border-slate-200 text-slate-800"
        />
      </aside>
    );
  }

  // Filter groups and items strictly by user's assigned permissions
  const visibleGroups = SIDEBAR_GROUPS.map((group) => {
    const visibleItems = group.items.filter((item) => {
      if (Array.isArray(item.permission)) {
        return hasAnyPermission(item.permission);
      }
      return hasPermission(item.permission);
    });
    return { ...group, items: visibleItems };
  }).filter((group) => group.items.length > 0);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-emerald-900 text-emerald-50 select-none border-r border-emerald-800">
      {/* Mobile top close bar */}
      <div className="lg:hidden h-12 px-4 flex items-center justify-between border-b border-emerald-800 shrink-0">
        <span className="font-semibold text-xs tracking-wider uppercase text-emerald-200">
          Navigation
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-emerald-200/80 hover:text-white hover:bg-emerald-800 p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-400"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Main Navigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {visibleGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <h3 className="px-3 text-[11px] font-semibold text-emerald-300/80 uppercase tracking-wider">
              {group.heading}
            </h3>
            <div className="space-y-0.5 pt-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const showEnquiryDot =
                  item.path === '/admin/enquiries' && canReadEnquiries && newCount > 0;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    title={showEnquiryDot ? enquiryCountLabel : undefined}
                    onClick={() => {
                      if (window.innerWidth < 1024 && onClose) {
                        onClose();
                      }
                    }}
                    className={({ isActive }) => {
                      const baseClasses = 'group/enquiry relative flex items-center h-8 px-3 rounded-lg text-xs font-medium transition-colors gap-2.5';
                      if (isActive) {
                        return `${baseClasses} bg-emerald-700 text-white font-semibold shadow-sm ring-1 ring-emerald-400/40`;
                      }
                      return `${baseClasses} text-emerald-100/85 hover:bg-emerald-800/70 hover:text-white`;
                    }}
                  >
                    {({ isActive }) => (
                      <>
                        {Icon && (
                          <Icon
                            className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-emerald-300/75 group-hover/enquiry:text-emerald-200'}`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{item.label}</span>
                        {showEnquiryDot && (
                          <>
                            <span className="sr-only">{enquiryCountLabel}</span>
                            <span
                              data-testid="enquiry-new-dot"
                              className="ml-auto relative inline-flex items-center justify-center w-2.5 h-2.5 shrink-0"
                            >
                              {shouldPulse && (
                                <span
                                  key={pulseKey}
                                  data-testid="enquiry-new-dot-pulse"
                                  aria-hidden="true"
                                  className="enquiry-dot-pulse absolute inset-0 rounded-full bg-blue-400/50"
                                />
                              )}
                              <span
                                aria-hidden="true"
                                className="relative inline-block w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white/80"
                              />
                            </span>
                            <span
                              role="tooltip"
                              className="pointer-events-none absolute right-2 -top-8 z-50 whitespace-nowrap rounded-md bg-emerald-950 border border-emerald-700 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition-opacity group-hover/enquiry:opacity-100 group-focus-visible/enquiry:opacity-100 group-focus/enquiry:opacity-100"
                            >
                              {enquiryCountLabel}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Branding */}
      <div className="p-3 border-t border-emerald-800 text-[11px] text-emerald-300/70 text-center shrink-0">
        Club Management
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Static Sidebar (>= 1024px) */}
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Off-Canvas Drawer (< 1024px) */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          {/* Drawer Panel */}
          <div className="relative w-64 max-w-[80vw] h-full shadow-xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
