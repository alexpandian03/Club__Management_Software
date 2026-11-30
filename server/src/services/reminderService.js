import { getClub } from '../dal/services/clubService.js';
import { findAllSubscriptionsForReminders } from '../dal/repositories/subscriptionRepository.js';
import {
  tryClaimReminder,
  attachEmailLogToReminder,
  existsReminderLog
} from '../dal/repositories/reminderLogRepository.js';
import { recomputeSubscriptionStatus } from '../dal/services/subscriptionStatus.js';
import { createUnsubscribeToken } from '../utils/unsubscribeToken.js';
import { enqueueEmail } from './notificationService.js';
import { logger } from '../utils/logger.js';
import { getAdminBaseUrl } from '../utils/urlHelper.js';

let clockFn = () => new Date();

export const setReminderClock = (fn) => {
  clockFn = typeof fn === 'function' ? fn : () => new Date();
};

export const resetReminderClock = () => {
  clockFn = () => new Date();
};

export const getIstDateKey = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
};

export const addDaysToDateKey = (dateKey, deltaDays) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(utc).toISOString().slice(0, 10);
};

/**
 * Evaluates all subscriptions for due/overdue/ending-soon reminders for `todayKey` (Asia/Kolkata).
 * Never backfills missed days; respects Member.emailOptOut and ReminderLog unique deduplication.
 */
export const runDueAndExpiryReminders = async ({
  dryRun = false,
  now = clockFn(),
  triggeredByUserId = null,
  source = 'scheduler'
} = {}) => {
  const todayKey = getIstDateKey(now);
  const club = await getClub();
  const cfg = club?.reminderSettings || {};

  const dueSoonEnabled = cfg.dueSoonEnabled !== false;
  const dueSoonDays = Number.isInteger(cfg.dueSoonDays) ? cfg.dueSoonDays : 7;
  const dueTodayEnabled = cfg.dueTodayEnabled !== false;
  const overdueEnabled = cfg.overdueEnabled !== false;
  const overdueDays = Number.isInteger(cfg.overdueDays) ? cfg.overdueDays : 7;
  const endingSoonEnabled = cfg.endingSoonEnabled !== false;
  const endingSoonDays = Number.isInteger(cfg.endingSoonDays) ? cfg.endingSoonDays : 14;

  const counts = {
    DUE_SOON: 0,
    DUE_TODAY: 0,
    OVERDUE: 0,
    ENDING_SOON: 0,
    total: 0
  };

  const skipped = {
    fullyPaid: 0,
    deactivatedOrInactive: 0,
    noEmail: 0,
    optedOut: 0,
    duplicate: 0
  };

  const subscriptions = await findAllSubscriptionsForReminders();
  const adminUrl = getAdminBaseUrl();

  for (const sub of subscriptions) {
    const member = sub.memberId;
    const derivedStatus = recomputeSubscriptionStatus(sub, member, now);
    const balance = Math.max(0, (sub.amountPayable || 0) - (sub.amountPaid || 0));

    if (!member || member.status === 'Deactivated' || derivedStatus === 'Inactive') {
      skipped.deactivatedOrInactive += 1;
      continue;
    }

    if (balance <= 0) {
      skipped.fullyPaid += 1;
      continue;
    }

    if (!member.email) {
      skipped.noEmail += 1;
      continue;
    }

    if (member.emailOptOut) {
      skipped.optedOut += 1;
      continue;
    }

    const dueDateKey = sub.dueDate ? getIstDateKey(sub.dueDate) : null;
    const endDateKey = sub.endDate ? getIstDateKey(sub.endDate) : null;

    const matchedKinds = [];
    if (dueSoonEnabled && dueDateKey && dueDateKey === addDaysToDateKey(todayKey, dueSoonDays)) {
      matchedKinds.push({ kind: 'DUE_SOON', dueKey: dueDateKey, targetDate: sub.dueDate });
    }
    if (dueTodayEnabled && dueDateKey && dueDateKey === todayKey) {
      matchedKinds.push({ kind: 'DUE_TODAY', dueKey: dueDateKey, targetDate: sub.dueDate });
    }
    if (overdueEnabled && dueDateKey && dueDateKey === addDaysToDateKey(todayKey, -overdueDays)) {
      matchedKinds.push({ kind: 'OVERDUE', dueKey: dueDateKey, targetDate: sub.dueDate });
    }
    if (endingSoonEnabled && endDateKey && endDateKey === addDaysToDateKey(todayKey, endingSoonDays)) {
      matchedKinds.push({ kind: 'ENDING_SOON', dueKey: endDateKey, targetDate: sub.endDate });
    }

    for (const match of matchedKinds) {
      if (dryRun) {
        const alreadySent = await existsReminderLog({
          subscriptionId: sub._id,
          kind: match.kind,
          dueKey: match.dueKey
        });
        if (alreadySent) {
          skipped.duplicate += 1;
        } else {
          counts[match.kind] += 1;
          counts.total += 1;
        }
        continue;
      }

      // Insert ReminderLog BEFORE queuing email to guarantee zero duplicates
      const claim = await tryClaimReminder({
        subscriptionId: sub._id,
        memberId: member._id,
        kind: match.kind,
        dueKey: match.dueKey
      });

      if (!claim) {
        skipped.duplicate += 1;
        continue;
      }

      const memberName = [member.title, member.firstName, member.lastName].filter(Boolean).join(' ').trim();
      const token = createUnsubscribeToken(member._id);
      const unsubscribeUrl = `${adminUrl}/unsubscribe?token=${encodeURIComponent(token)}`;

      const emailLog = await enqueueEmail({
        type: 'SUBSCRIPTION_REMINDER',
        to: member.email,
        recipientMemberId: member._id,
        templateData: {
          reminder: {
            kind: match.kind,
            memberName,
            planTitle: sub.title,
            balance,
            targetDate: match.targetDate
          },
          unsubscribeUrl
        }
      });

      await attachEmailLogToReminder(claim._id, emailLog._id);
      counts[match.kind] += 1;
      counts.total += 1;
    }
  }

  const summary = {
    dryRun: Boolean(dryRun),
    dateKey: todayKey,
    counts,
    skipped
  };

  logger.info(
    {
      audit: 'REMINDER_RUN',
      source,
      dryRun: Boolean(dryRun),
      dateKey: todayKey,
      triggeredByUserId: triggeredByUserId ? String(triggeredByUserId) : null,
      counts,
      skipped
    },
    dryRun ? 'Reminder dry-run completed' : 'Reminder run completed'
  );

  return summary;
};
