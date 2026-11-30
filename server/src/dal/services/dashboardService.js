import { getRolePermissions } from './roleService.js';
import { getClub } from './clubService.js';
import { isProjectScopedUser } from './accountService.js';
import { getMemberDashboardMetrics } from '../repositories/memberRepository.js';
import { getDuesDashboardMetrics, findAttentionDues } from '../repositories/subscriptionRepository.js';
import { findRecentPayments } from '../repositories/paymentRepository.js';
import { getAggregatedSummary, findTransactions } from '../repositories/accountRepository.js';
import { findUpcomingProjects } from '../repositories/projectRepository.js';
import { findUpcomingMeetings } from '../repositories/meetingRepository.js';
import {
  toStartOfDayKolkata,
  getFiscalYearRangeKolkata
} from '../../utils/dateHelper.js';

/**
 * Computes aggregated dashboard metrics filtered strictly by the caller's verified permissions.
 * Sections for which the caller lacks permissions are completely absent (omitted keys), never null.
 */
export const getDashboardSummary = async (user) => {
  const roleId = user.roleId?._id || user.roleId;
  const permissions = roleId ? await getRolePermissions(roleId) : [];

  const hasDashboardRead = permissions.includes('*') || permissions.includes('dashboard:read');
  if (!hasDashboardRead) {
    const err = new Error('Forbidden: Requires "dashboard:read" permission.');
    err.statusCode = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }

  const data = {};
  const now = new Date();

  // Lazy club settings load for fiscal year calculations
  let clubCache = null;
  const getClubSettings = async () => {
    if (!clubCache) {
      clubCache = await getClub();
    }
    return clubCache;
  };

  const club = await getClubSettings();
  const { startDate, endDate, fiscalYearLabel } = getFiscalYearRangeKolkata(
    now,
    club?.fiscalYearStartMonth || 4
  );
  data.fiscalYear = fiscalYearLabel;

  // 1. Members metrics (members:read)
  if (permissions.includes('*') || permissions.includes('members:read')) {
    data.members = await getMemberDashboardMetrics(startDate, endDate);
  }

  // 2. Dues metrics & Attention Dues (subscriptions:read)
  // Derived dynamically, excluding subscriptions belonging to Deactivated members
  if (permissions.includes('*') || permissions.includes('subscriptions:read')) {
    data.dues = await getDuesDashboardMetrics(now);
    data.attentionDues = await findAttentionDues(5, now);
  }

  // 3. Recent Payments (payments:read)
  if (permissions.includes('*') || permissions.includes('payments:read')) {
    data.recentPayments = await findRecentPayments(5);
  }

  // 4. Financial metrics (accounts:read, omitted for project-scoped users)
  const canReadFinance =
    (permissions.includes('*') || permissions.includes('accounts:read')) &&
    !isProjectScopedUser(user, permissions);

  if (canReadFinance) {
    const [summary, ledgerResult] = await Promise.all([
      getAggregatedSummary({
        transactionDate: { $gte: startDate, $lte: endDate }
      }),
      findTransactions(
        { category: { $ne: 'Subscription' } },
        { limit: 5, sort: { transactionDate: -1, createdAt: -1 } }
      )
    ]);
    data.finance = {
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      netBalance: summary.netBalance
    };
    data.recentTransactions = ledgerResult.data || [];
  }

  // 5. Upcoming Activity metrics (projects:read, meetings:read)
  const canProjects = permissions.includes('*') || permissions.includes('projects:read');
  const canMeetings = permissions.includes('*') || permissions.includes('meetings:read');

  if (canProjects || canMeetings) {
    const startOfToday = toStartOfDayKolkata(now);
    const activity = {};

    if (canProjects) {
      activity.upcomingProjects = await findUpcomingProjects(5, startOfToday);
    }
    if (canMeetings) {
      activity.upcomingMeetings = await findUpcomingMeetings(5, startOfToday);
    }

    data.activity = activity;
  }

  return data;
};
