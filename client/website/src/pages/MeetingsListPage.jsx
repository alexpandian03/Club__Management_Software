import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Users, Award, Shield } from 'lucide-react';
import { usePublicMeetings } from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { StatusBadge } from '../components/common/Badge.jsx';
import { CardSkeleton } from '../components/common/LoadingSkeleton.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Pagination from '../components/common/Pagination.jsx';

export const MeetingsListPage = () => {
  useDocumentTitle('Club Meetings');
  const [tab, setTab] = useState('upcoming'); // 'upcoming' | 'past'
  const [typeFilter, setTypeFilter] = useState('All');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = usePublicMeetings({
    page,
    limit: 20
  });

  const meetings = Array.isArray(data?.data) ? data.data : [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const now = new Date();

  // Split into upcoming vs past based on meetingDate
  const filteredMeetings = meetings.filter((meeting) => {
    const meetingDate = new Date(meeting.meetingDate);
    const isUpcoming = meetingDate >= now;
    if (tab === 'upcoming' && !isUpcoming) return false;
    if (tab === 'past' && isUpcoming) return false;

    if (typeFilter !== 'All' && meeting.meetingType !== typeFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-navy-950 tracking-tight">
          Club Meetings & Schedule
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Join our regular fellowships, committee sessions, and general body assemblies as we plan service initiatives and celebrate community.
        </p>
      </div>

      {/* Tabs & Type Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        {/* Upcoming vs Past Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900 ${
              tab === 'upcoming'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Upcoming Meetings
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-navy-900 ${
              tab === 'past'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Past Meetings
          </button>
        </div>

        {/* Meeting Type Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="meeting-type-select" className="text-xs font-semibold text-slate-600">
            Type:
          </label>
          <select
            id="meeting-type-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-900"
          >
            <option value="All">All Types</option>
            <option value="Regular">Regular</option>
            <option value="Board">Board</option>
            <option value="AGM">AGM</option>
            <option value="Fellowship">Fellowship</option>
            <option value="Committee">Committee</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <CardSkeleton count={4} />
      ) : isError ? (
        <ErrorState
          message={error?.message || 'Unable to load meetings at this time.'}
          onRetry={refetch}
        />
      ) : filteredMeetings.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No upcoming meetings scheduled' : 'No past meetings found'}
          message={
            tab === 'upcoming'
              ? 'Check back soon for upcoming meeting announcements and schedules.'
              : 'No past meetings matching the selected filter.'
          }
        />
      ) : (
        <div className="space-y-6">
          {filteredMeetings.map((meeting) => (
            <div
              key={meeting._id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={meeting.meetingType} />
                  </div>
                  <h2 className="font-serif font-bold text-xl sm:text-2xl text-navy-950 pt-1">
                    {meeting.title}
                  </h2>
                </div>
                <div className="text-right sm:shrink-0">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gold-100 text-gold-600 text-xs font-semibold">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {new Date(meeting.meetingDate).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Time & Venue */}
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-600 pt-1 border-t border-slate-100">
                {meeting.startTime && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-gold-500" />
                    <span>
                      {meeting.startTime} {meeting.endTime ? `to ${meeting.endTime}` : ''}
                    </span>
                  </div>
                )}
                {meeting.venue && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-gold-500" />
                    <span>{meeting.venue}</span>
                  </div>
                )}
              </div>

              {/* Description */}
              {meeting.description && (
                <p className="text-sm text-slate-700 leading-relaxed pt-2">
                  {meeting.description}
                </p>
              )}

              {/* Special Guests if any */}
              {Array.isArray(meeting.specialGuests) && meeting.specialGuests.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-gold-500" />
                    <span>Special Guests</span>
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {meeting.specialGuests.map((guest, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <strong className="text-slate-900">{guest.name}</strong>
                        {guest.designation && <span className="text-slate-500"> ({guest.designation})</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sponsors if any */}
              {Array.isArray(meeting.sponsors) && meeting.sponsors.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-gold-500" />
                    <span>Meeting Sponsors</span>
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {meeting.sponsors.map((sponsor, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        {sponsor.logoUrl && (
                          <img src={sponsor.logoUrl} alt={sponsor.name} className="w-5 h-5 object-contain" />
                        )}
                        <span className="font-medium text-slate-800">{sponsor.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};

export default MeetingsListPage;
