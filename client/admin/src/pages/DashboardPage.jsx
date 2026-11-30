import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '../components/common/PageHeader.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';
import { formatCurrency, formatDerivedCurrency, formatDate } from '../utils/formatters.js';

export const DashboardPage = () => {
  const { user, hasPermission } = useAuth();

  const isProjectManager =
    user?.roleName === 'Project Manager' ||
    (hasPermission('project_expense_create') && !hasPermission('accounts:manage'));

  const {
    data: summaryData,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get('/dashboard/summary');
      return res.data?.data || {};
    },
    staleTime: 60 * 1000
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Dashboard"
          subtitle="Loading fiscal performance..."
        />
        <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <div className="w-24 h-3 bg-slate-200 rounded" />
                <div className="w-20 h-8 bg-slate-200 rounded" />
                <div className="w-32 h-3 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Dashboard"
          subtitle="Fiscal performance overview"
        />
        <div className="p-8 bg-white rounded-xl border border-red-200 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            Failed to load dashboard metrics
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {error?.message || 'Unable to retrieve operational metrics from the server.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  const {
    fiscalYear,
    members,
    dues,
    recentPayments,
    recentTransactions,
    finance,
    activity
  } = summaryData || {};

  const upcomingProjects = activity?.upcomingProjects || [];
  const upcomingMeetings = activity?.upcomingMeetings || [];

  const showMembersKPI = Boolean(members && (hasPermission('*') || hasPermission('members:read')));
  const showDuesKPI = Boolean(dues && (hasPermission('*') || hasPermission('subscriptions:read')));

  const kpiCount = (showMembersKPI ? 1 : 0) + (showDuesKPI ? 3 : 0);
  const hasAnySection = Boolean(
    showMembersKPI ||
    showDuesKPI ||
    (recentPayments && recentPayments.length > 0) ||
    (recentTransactions && recentTransactions.length > 0) ||
    finance ||
    upcomingProjects.length > 0 ||
    upcomingMeetings.length > 0
  );

  const kpiColsClass =
    kpiCount === 4
      ? 'sm:grid-cols-4'
      : kpiCount === 3
      ? 'sm:grid-cols-3'
      : kpiCount === 2
      ? 'sm:grid-cols-2'
      : 'sm:grid-cols-1';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle={`Fiscal year ${fiscalYear || '2026-27'}`}
      />

      {!hasAnySection ? (
        <div className="border border-slate-200 rounded-xl bg-white p-12 text-center shadow-none">
          <Sparkles className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">
            Welcome to the Club Portal
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
            Your assigned role does not include permissions for general operational summaries, or no active records exist yet. Use the sidebar to navigate to your authorized workspaces.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip Card */}
          {kpiCount > 0 && (
            <div className="bg-white border border-[#D5E2DC] rounded-xl overflow-hidden shadow-xs">
              <div
                className={`grid grid-cols-1 ${kpiColsClass} divide-y sm:divide-y-0 sm:divide-x divide-[#E3ECE7]`}
              >
                {/* 1. Active members */}
                {showMembersKPI && (
                  <div className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-900/65 uppercase tracking-wider">
                        Active members
                      </span>
                      {hasPermission('members:read') && (
                        <Link
                          to="/admin/members"
                          className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold"
                        >
                          View Directory
                        </Link>
                      )}
                    </div>
                    <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono">
                      {members.active ?? 0}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {members.newThisFiscalYear ?? 0} joined this year
                    </p>
                    <span className="sr-only">Total enrolled: {members.total ?? 0}</span>
                  </div>
                )}

                {/* 2. Collected */}
                {showDuesKPI && (
                  <div className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Collected
                      </span>
                      {hasPermission('subscriptions:read') && (
                        <Link
                          to="/admin/subscriptions"
                          className="text-xs text-slate-900 underline hover:text-slate-700 font-medium sm:hidden"
                        >
                          Manage Subscriptions
                        </Link>
                      )}
                    </div>
                    <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono">
                      {formatCurrency(dues.collected || 0)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      of {formatCurrency(dues.totalPayable || 0)} payable
                    </p>
                  </div>
                )}

                {/* 3. Outstanding */}
                {showDuesKPI && (
                  <div className="p-5">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Outstanding
                    </span>
                    <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono">
                      {formatCurrency(dues.outstandingBalance || 0)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      across {dues.outstandingMembersCount ?? 0} members
                    </p>
                  </div>
                )}

                {/* 4. Overdue */}
                {showDuesKPI && (
                  <div className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-900/65 uppercase tracking-wider">
                        Overdue
                      </span>
                      {hasPermission('subscriptions:read') && (
                        <Link
                          to="/admin/subscriptions"
                          className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold"
                        >
                          View all
                        </Link>
                      )}
                    </div>
                    <p className="text-3xl font-semibold text-red-600 mt-2 font-mono">
                      {dues.overdueCount ?? 0}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">past due date</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Two cards side by side: Recent payments & Dues needing attention */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent payments Card */}
            {(hasPermission('*') || hasPermission('payments:read')) && recentPayments && (
              <div className="bg-white border border-[#D5E2DC] rounded-xl p-5 shadow-xs flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-[#E3ECE7]">
                  <h3 className="text-sm font-semibold text-emerald-950">Recent payments</h3>
                  <Link
                    to="/admin/payments"
                    className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold"
                  >
                    View all
                  </Link>
                </div>
                <div className="mt-3 overflow-x-auto flex-1">
                  {recentPayments.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No recent payments recorded.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-slate-400 font-semibold uppercase text-[11px] border-b border-slate-100">
                          <th className="pb-2 font-medium">Receipt</th>
                          <th className="pb-2 font-medium">Member</th>
                          <th className="pb-2 font-medium">Mode</th>
                          <th className="pb-2 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentPayments.map((p) => (
                          <tr key={p._id} className="h-10 hover:bg-slate-50/50">
                            <td className="py-2 font-mono text-slate-600">
                              {p.receiptNumber}
                            </td>
                            <td className="py-2 font-medium text-slate-900">
                              {p.member
                                ? `${p.member.firstName} ${p.member.lastName}`
                                : 'Member'}
                            </td>
                            <td className="py-2 text-slate-600">{p.paymentMode}</td>
                            <td className="py-2 font-mono text-right font-medium text-slate-900">
                              {formatCurrency(p.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* Income & Expenses Card (Project, Donation, Sponsorship, Other Income & Expenses) */}
            {(hasPermission('*') || hasPermission('accounts:read')) && !isProjectManager && (recentTransactions || finance) && (
              <div className="bg-white border border-[#D5E2DC] rounded-xl p-5 shadow-xs flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-[#E3ECE7]">
                  <h3 className="text-sm font-semibold text-emerald-950">
                    Income &amp; Expenses
                  </h3>
                  <Link
                    to="/admin/accounts"
                    className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold"
                  >
                    View all
                  </Link>
                </div>
                <div className="mt-3 divide-y divide-slate-100 flex-1">
                  {!recentTransactions || recentTransactions.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No project, donation, sponsorship, or expense entries recorded.
                    </p>
                  ) : (
                    recentTransactions.map((tx) => {
                      const isIncome = tx.type === 'Income';
                      const isPositive = isIncome ? !tx.isReversal : Boolean(tx.isReversal);
                      return (
                        <div
                          key={tx._id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  isIncome
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-red-50 text-red-700 border border-red-200'
                                }`}
                              >
                                {tx.type}
                              </span>
                              <span className="font-semibold text-slate-900 truncate">
                                {tx.category}
                              </span>
                              {tx.isReversal && (
                                <span className="text-[10px] font-medium text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                                  Reversal
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 text-[11px] truncate mt-0.5">
                              {tx.description || tx.payerOrPayee || formatDate(tx.transactionDate)}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-semibold text-right shrink-0 ${
                              isPositive ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {isPositive ? '+' : '-'} {formatCurrency(tx.amount || 0)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Fiscal Performance Section */}
          {finance && !isProjectManager && (
            <div className="bg-white border border-[#D5E2DC] rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-[#E3ECE7]">
                <h3 className="text-sm font-semibold text-emerald-950">
                  Fiscal Performance
                </h3>
                {hasPermission('accounts:read') && (
                  <Link
                    to="/admin/accounts"
                    className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold"
                  >
                    Financial Analytics
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/70 rounded-lg">
                  <span className="text-xs font-medium text-emerald-900/75">Total Income</span>
                  <p className="text-xl font-mono font-semibold text-emerald-800 mt-1">
                    {formatCurrency(finance.totalIncome || 0)}
                  </p>
                </div>
                <div className="p-3.5 bg-rose-50/50 border border-rose-200/70 rounded-lg">
                  <span className="text-xs font-medium text-rose-900/75">Total Expenses</span>
                  <p className="text-xl font-mono font-semibold text-rose-700 mt-1">
                    {formatCurrency(finance.totalExpenses || 0)}
                  </p>
                </div>
                <div className="p-3.5 bg-[#F4F8F6] border border-[#D5E2DC] rounded-lg">
                  <span className="text-xs font-medium text-slate-600">Net Balance</span>
                  <p
                    className={`text-xl font-mono font-semibold mt-1 ${
                      finance.netBalance >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatDerivedCurrency(finance.netBalance || 0)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Upcoming Activity Section: Projects and Meetings */}
          {activity && (upcomingProjects.length > 0 || upcomingMeetings.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {upcomingProjects.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-none space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Upcoming Projects
                    </h3>
                    {hasPermission('projects:read') && (
                      <Link
                        to="/admin/projects"
                        className="text-xs text-slate-900 underline hover:text-slate-700 font-medium"
                      >
                        View all
                      </Link>
                    )}
                  </div>
                  <div className="space-y-2">
                    {upcomingProjects.map((project) => (
                      <div
                        key={project._id}
                        className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-slate-900 truncate">
                          {project.title}
                        </span>
                        <span className="text-slate-500 text-[11px] shrink-0">
                          {formatDate(project.startDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {upcomingMeetings.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-none space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Upcoming Meetings
                    </h3>
                    {hasPermission('meetings:read') && (
                      <Link
                        to="/admin/meetings"
                        className="text-xs text-slate-900 underline hover:text-slate-700 font-medium"
                      >
                        View all
                      </Link>
                    )}
                  </div>
                  <div className="space-y-2">
                    {upcomingMeetings.map((meeting) => (
                      <div
                        key={meeting._id}
                        className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-slate-900 truncate">
                          {meeting.title}
                        </span>
                        <span className="text-slate-500 text-[11px] shrink-0">
                          {formatDate(meeting.meetingDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
