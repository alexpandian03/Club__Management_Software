import React, { useState, useEffect, useMemo } from 'react';
import { Search, Briefcase, Tag, Award, Crown, Shield, Landmark, FileText } from 'lucide-react';
import { usePublicMembers } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Pagination from '../components/common/Pagination.jsx';

const ROLE_PRIORITY = {
  president: 1,
  'vice president': 2,
  treasurer: 3,
  secretary: 4
};

const getRolePriority = (clubRole = '') => {
  const normalized = String(clubRole || '').trim().toLowerCase();
  return ROLE_PRIORITY[normalized] || 5;
};

const LEADERSHIP_CARD_STYLES = {
  president: {
    card: 'bg-gradient-to-b from-amber-50/80 via-white to-white border-2 border-amber-400/80 shadow-md',
    topBar: 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600',
    avatarRing: 'border-2 border-amber-500 ring-4 ring-amber-100',
    badge: 'bg-amber-100 text-amber-900 border border-amber-300',
    Icon: Crown
  },
  'vice president': {
    card: 'bg-gradient-to-b from-slate-100/80 via-white to-white border-2 border-navy-700/40 shadow-md',
    topBar: 'bg-gradient-to-r from-navy-800 via-navy-700 to-navy-900',
    avatarRing: 'border-2 border-navy-800 ring-4 ring-slate-200',
    badge: 'bg-navy-900 text-white border border-navy-700',
    Icon: Shield
  },
  treasurer: {
    card: 'bg-gradient-to-b from-emerald-50/75 via-white to-white border-2 border-emerald-600/45 shadow-md',
    topBar: 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700',
    avatarRing: 'border-2 border-emerald-600 ring-4 ring-emerald-100',
    badge: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    Icon: Landmark
  },
  secretary: {
    card: 'bg-gradient-to-b from-indigo-50/75 via-white to-white border-2 border-indigo-500/45 shadow-md',
    topBar: 'bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700',
    avatarRing: 'border-2 border-indigo-600 ring-4 ring-indigo-100',
    badge: 'bg-indigo-100 text-indigo-900 border border-indigo-300',
    Icon: FileText
  }
};

const getCardStyle = (clubRole = '') => {
  const normalized = String(clubRole || '').trim().toLowerCase();
  return (
    LEADERSHIP_CARD_STYLES[normalized] || {
      card: 'bg-white border border-slate-200 shadow-sm',
      topBar: null,
      avatarRing: 'border-2 border-gold-500/30',
      badge: 'bg-gold-100 text-gold-600',
      Icon: Award
    }
  );
};

export const MembersPage = () => {
  useDocumentTitle('Member Directory');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  // 300ms debounce for search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = usePublicMembers({
    page,
    limit: 18,
    search: debouncedSearch
  });

  const rawMembers = data?.data;
  const members = useMemo(() => {
    const list = Array.isArray(rawMembers) ? rawMembers : [];
    return [...list].sort((a, b) => getRolePriority(a.clubRole) - getRolePriority(b.clubRole));
  }, [rawMembers]);
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const getInitials = (firstName = '', lastName = '') => {
    const f = firstName.trim().charAt(0);
    const l = lastName.trim().charAt(0);
    return (f + l).toUpperCase() || 'M';
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-navy-950 tracking-tight">
          Member Directory
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Meet the civic leaders, business executives, and dedicated professionals who power our club&apos;s community fellowship.
        </p>
      </div>

      {/* Search Bar */}
      <div className="max-w-md relative">
        <label htmlFor="member-search" className="sr-only">Search members</label>
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          id="member-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name, role, or business..."
          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900 shadow-xs placeholder:text-slate-400"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : isError ? (
        <ErrorState
          message={error?.message || 'Unable to load member directory at this time.'}
          onRetry={refetch}
        />
      ) : members.length === 0 ? (
        <EmptyState
          title="No members found"
          message={
            debouncedSearch
              ? `No members found matching "${debouncedSearch}".`
              : 'No public members currently listed.'
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {members.map((member, index) => {
              const fullName = [member.title, member.firstName, member.lastName].filter(Boolean).join(' ');
              const initials = getInitials(member.firstName, member.lastName);
              const style = getCardStyle(member.clubRole);
              const RoleIcon = style.Icon;
              const isLeadership = getRolePriority(member.clubRole) <= 4;

              return (
                <div
                  key={`${member.firstName}-${member.lastName}-${index}`}
                  data-role={member.clubRole || 'Member'}
                  className={`${style.card} rounded-2xl p-6 flex flex-col items-center text-center hover:shadow-lg transition-shadow relative overflow-hidden`}
                >
                  {style.topBar && (
                    <div className={`absolute top-0 inset-x-0 h-1.5 ${style.topBar}`} aria-hidden="true" />
                  )}

                  {/* Photo or Initials Avatar */}
                  <div className={`w-24 h-24 mb-4 rounded-full overflow-hidden ${style.avatarRing} shadow-xs bg-slate-100 flex items-center justify-center shrink-0 ${isLeadership ? 'mt-1' : ''}`}>
                    {member.profilePhotoUrl ? (
                      <img
                        src={member.profilePhotoUrl}
                        alt={fullName}
                        loading="lazy"
                        className="w-full h-full object-cover"
                        width="96"
                        height="96"
                      />
                    ) : (
                      <span className="font-serif font-bold text-xl text-navy-900">
                        {initials}
                      </span>
                    )}
                  </div>

                  {/* Name */}
                  <h2 className="font-serif font-bold text-lg text-navy-950 line-clamp-1 mb-1">
                    {fullName}
                  </h2>

                  {/* Club Role */}
                  {member.clubRole && (
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${style.badge} text-xs font-semibold mb-3`}>
                      <RoleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{member.clubRole}</span>
                    </div>
                  )}

                  {/* Business Classification & Name */}
                  {(member.businessName || member.businessClassification) && (
                    <div className="w-full pt-3 mt-auto border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      {member.businessName && (
                        <div className="flex items-center justify-center gap-1.5 font-medium text-slate-800 line-clamp-1">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{member.businessName}</span>
                        </div>
                      )}
                      {member.businessClassification && (
                        <div className="flex items-center justify-center gap-1.5 text-slate-500 line-clamp-1">
                          <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{member.businessClassification}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
};

export default MembersPage;
