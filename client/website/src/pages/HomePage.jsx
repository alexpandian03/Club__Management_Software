import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Users,
  Award,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import {
  usePublicSettings,
  usePublicProjects,
  usePublicMeetings,
  usePublicNews
} from '../services/publicQueries.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { StatusBadge, CategoryBadge } from '../components/common/Badge.jsx';

export const HomePage = () => {
  useDocumentTitle('Home');
  const { data: settings } = usePublicSettings();

  // Fetch sections with limit=3 or limit=5
  const upcomingProjectsQuery = usePublicProjects({ status: 'Upcoming', limit: 3 });
  const completedProjectsQuery = usePublicProjects({ status: 'Completed', limit: 3 });
  const newsQuery = usePublicNews({ limit: 3 });
  const meetingsQuery = usePublicMeetings({ limit: 5 });

  const clubName = settings?.clubName || 'Club Management Software';
  const motto = settings?.motto || 'Service Above Self • We Serve';

  // Compute next meeting if any
  const now = new Date();
  const allMeetings = Array.isArray(meetingsQuery.data?.data) ? meetingsQuery.data.data : [];
  const nextMeeting = allMeetings
    .filter((m) => new Date(m.meetingDate) >= now)
    .sort((a, b) => new Date(a.meetingDate) - new Date(b.meetingDate))[0];

  const upcomingProjects = Array.isArray(upcomingProjectsQuery.data?.data)
    ? upcomingProjectsQuery.data.data
    : [];

  const completedProjects = Array.isArray(completedProjectsQuery.data?.data)
    ? completedProjectsQuery.data.data
    : [];

  const latestNews = Array.isArray(newsQuery.data?.data) ? newsQuery.data.data : [];

  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      {/* 1. HERO BANNER */}
      <section className="relative overflow-hidden bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white py-20 sm:py-28 lg:py-32">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(theme(colors.gold.500)_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-500 text-xs font-semibold uppercase tracking-wider mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Community • Fellowship • Service</span>
          </div>
          <h1 className="font-serif font-bold text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight max-w-4xl mx-auto leading-tight sm:leading-tight">
            {clubName}
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto font-light leading-relaxed">
            {motto}
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-gold-500 hover:bg-gold-600 text-navy-950 transition-colors shadow-md focus:outline-none focus:ring-2 focus:ring-gold-500 focus:ring-offset-2 focus:ring-offset-navy-950"
            >
              <span>Explore Projects</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-white"
            >
              <span>Get in Touch</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. NEXT UPCOMING MEETING (Hidden if none) */}
      {nextMeeting && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 sm:-mt-16 relative z-10">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold-100 text-gold-600">
                  Next Club Meeting
                </span>
                <StatusBadge status={nextMeeting.meetingType} />
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-navy-950">
                {nextMeeting.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-600 pt-1">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-gold-500" />
                  <span>{new Date(nextMeeting.meetingDate).toLocaleDateString('en-IN', { dateStyle: 'long' })}</span>
                </div>
                {nextMeeting.startTime && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-gold-500" />
                    <span>{nextMeeting.startTime} {nextMeeting.endTime ? `- ${nextMeeting.endTime}` : ''}</span>
                  </div>
                )}
                {nextMeeting.venue && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-gold-500" />
                    <span>{nextMeeting.venue}</span>
                  </div>
                )}
              </div>
            </div>
            <Link
              to="/meetings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900 hover:text-navy-700 whitespace-nowrap"
            >
              <span>View Meetings Calendar</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* 3. UPCOMING PROJECTS (Hidden if empty) */}
      {upcomingProjects.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gold-600 mb-1">
                Initiatives
              </div>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-navy-950">
                Upcoming Projects
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900 hover:text-navy-700"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingProjects.map((project) => (
              <article
                key={project._id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                {project.photos?.[0] ? (
                  <img
                    src={project.photos[0]}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-48 bg-slate-100 flex items-center justify-center text-slate-400">
                    <Award className="w-8 h-8 opacity-40" />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CategoryBadge category={project.category} />
                      <StatusBadge status={project.status} />
                    </div>
                    <h3 className="font-serif font-bold text-lg text-navy-950 line-clamp-2 mb-2">
                      {project.title}
                    </h3>
                    {project.chairmanName && (
                      <p className="text-xs text-slate-500 mb-3">
                        Led by: <span className="font-medium text-slate-700">{project.chairmanName}</span>
                      </p>
                    )}
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {new Date(project.startDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    <Link
                      to={`/projects/${project._id}`}
                      className="text-xs font-semibold text-navy-900 hover:text-gold-600 inline-flex items-center gap-1"
                    >
                      <span>Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 4. RECENT COMPLETED PROJECTS (Hidden if empty) */}
      {completedProjects.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gold-600 mb-1">
                Civic Impact
              </div>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-navy-950">
                Recent Completed Projects
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900 hover:text-navy-700"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {completedProjects.map((project) => (
              <article
                key={project._id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                {project.photos?.[0] ? (
                  <img
                    src={project.photos[0]}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-48 bg-slate-100 flex items-center justify-center text-slate-400">
                    <Award className="w-8 h-8 opacity-40" />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CategoryBadge category={project.category} />
                      <StatusBadge status={project.status} />
                    </div>
                    <h3 className="font-serif font-bold text-lg text-navy-950 line-clamp-2 mb-2">
                      {project.title}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-slate-600 mb-3">
                      {project.beneficiaryCount > 0 && (
                        <span>
                          <strong>{project.beneficiaryCount.toLocaleString('en-IN')}</strong> Beneficiaries
                        </span>
                      )}
                      {project.manHours > 0 && (
                        <span>
                          <strong>{project.manHours}</strong> Hours
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {new Date(project.startDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                    </span>
                    <Link
                      to={`/projects/${project._id}`}
                      className="text-xs font-semibold text-navy-900 hover:text-gold-600 inline-flex items-center gap-1"
                    >
                      <span>Read Story</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 5. LATEST NEWS (Hidden if empty) */}
      {latestNews.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-gold-600 mb-1">
                Updates
              </div>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-navy-950">
                Latest News & Stories
              </h2>
            </div>
            <Link
              to="/news"
              className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900 hover:text-navy-700"
            >
              <span>All News</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestNews.map((article) => (
              <article
                key={article._id || article.slug}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                {article.featuredImageUrl ? (
                  <img
                    src={article.featuredImageUrl}
                    alt={article.title}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-48 bg-slate-100 flex items-center justify-center text-slate-400">
                    <Users className="w-8 h-8 opacity-40" />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CategoryBadge category={article.category} />
                      <span className="text-xs text-slate-500">
                        {new Date(article.publishedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-lg text-navy-950 line-clamp-2 mb-2">
                      {article.title}
                    </h3>
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">By {article.authorName}</span>
                    <Link
                      to={`/news/${article.slug}`}
                      className="text-xs font-semibold text-navy-900 hover:text-gold-600 inline-flex items-center gap-1"
                    >
                      <span>Read Article</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 6. QUICK CONTACT BLOCK */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-navy-900 text-white rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
          <div className="space-y-3 text-center md:text-left">
            <h2 className="font-serif font-bold text-2xl sm:text-3xl text-white">
              Interested in Becoming a Member?
            </h2>
            <p className="text-sm text-slate-300 max-w-xl">
              Join our fellowship of dedicated community leaders making a tangible difference in society. Connect with us to attend our next meeting.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-gold-500 hover:bg-gold-600 text-navy-950 transition-colors shrink-0 shadow-md focus:outline-none focus:ring-2 focus:ring-gold-500"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
