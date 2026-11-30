import React, { useState, useRef, useEffect } from 'react';
import { Menu, LogOut, ChevronDown, User, KeyRound, Globe, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApiQuery } from '../../hooks/useApi.js';
import api from '../../services/api.js';
import { getPublicPageUrl } from '../../utils/publicUrl.js';
import ChangePasswordModal from './ChangePasswordModal.jsx';

export const getClubInitials = (name) => {
  if (!name || typeof name !== 'string') return 'C';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'C';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

export const TopBar = ({ onToggleSidebar }) => {
  const { user, role, logout } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const dropdownRef = useRef(null);

  // Fetch Club Settings for branding (club name and logo)
  const { data: settingsData } = useApiQuery(
    ['club-settings-header'],
    async () => {
      const res = await api.get('/settings');
      return res.data.data;
    },
    {
      staleTime: 5 * 60 * 1000,
      showErrorToast: false
    }
  );

  const clubName = settingsData?.clubName || 'Club Management';
  const logoUrl = settingsData?.logoUrl;

  // Reset image error state whenever logoUrl changes
  useEffect(() => {
    setImageError(false);
  }, [logoUrl]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="h-14 bg-white border-b border-emerald-900/15 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
      {/* Left: Mobile hamburger + Club Emblem & Name */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 -ml-1 text-emerald-900 hover:text-emerald-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 truncate">
          {logoUrl && !imageError ? (
            <img
              src={logoUrl}
              alt={clubName}
              onError={() => setImageError(true)}
              className="w-8 h-8 object-contain rounded-lg border border-emerald-900/15 shrink-0"
            />
          ) : (
            <div
              data-testid="club-logo-placeholder"
              className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold text-xs flex items-center justify-center shrink-0 uppercase select-none"
              aria-hidden="true"
            >
              {getClubInitials(clubName)}
            </div>
          )}
          <span className="font-semibold text-sm text-emerald-950 truncate">
            {clubName}
          </span>
        </div>
      </div>

      {/* Right: Public Website Link + User Profile Menu */}
      <div className="flex items-center gap-3">
        <a
          href={getPublicPageUrl('/')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100 text-xs font-medium transition-colors shrink-0"
          title="Open Public Club Website"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          <span className="hidden sm:inline">Visit Website</span>
          <ExternalLink className="w-3 h-3 text-emerald-700/80" aria-hidden="true" />
        </a>

        <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsDropdownOpen((prev) => !prev)}
          className="flex items-center gap-2.5 p-1 rounded-lg text-slate-700 hover:bg-emerald-50/70 focus:outline-none focus:ring-2 focus:ring-emerald-700 transition-colors"
          aria-expanded={isDropdownOpen}
          aria-haspopup="true"
        >
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-semibold text-slate-900 leading-tight truncate max-w-[160px]">
              {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : (user?.email || 'Admin')}
            </span>
            <span className="text-[11px] text-emerald-800/80 leading-tight">
              {role?.name || user?.role || ''}
            </span>
            {user?.email && <span className="sr-only">{user.email}</span>}
          </div>
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold text-xs flex items-center justify-center shrink-0">
            {(user?.firstName || user?.email || 'A').charAt(0).toUpperCase()}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>

        {/* Dropdown Menu */}
        {isDropdownOpen && (
          <div
            className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100"
            role="menu"
            aria-orientation="vertical"
          >
            <div className="px-3 py-2 border-b border-slate-100 sm:hidden">
              <p className="text-xs font-semibold text-slate-800 truncate">{user?.email}</p>
              <p className="text-[10px] text-slate-500">{role?.name || user?.role || ''}</p>
            </div>
            <div className="px-3 py-1.5 text-[11px] text-slate-500 hidden sm:block">
              Role: <span className="font-semibold text-slate-700">{role?.name || user?.role || ''}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsDropdownOpen(false);
                setIsChangePasswordOpen(true);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 text-left transition-colors font-medium border-t border-slate-100"
              role="menuitem"
            >
              <KeyRound className="w-4 h-4 text-slate-500" />
              Change Password
            </button>
            <button
              type="button"
              onClick={() => {
                setIsDropdownOpen(false);
                logout();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 text-left transition-colors font-medium border-t border-slate-100"
              role="menuitem"
            >
              <LogOut className="w-4 h-4" />
              Log out
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Voluntary Change Password Modal */}
      {isChangePasswordOpen && (
        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
        />
      )}
    </header>
  );
};

export default TopBar;
