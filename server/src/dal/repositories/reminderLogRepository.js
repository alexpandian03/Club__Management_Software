import { ReminderLog } from '../../models/index.js';

/**
 * Attempts to atomically claim a reminder slot via unique index (subscriptionId, kind, dueKey).
 * Returns the created document if claimed, or null if a duplicate already exists.
 */
export const tryClaimReminder = async ({ subscriptionId, memberId, kind, dueKey }) => {
  try {
    const doc = await ReminderLog.create({
      subscriptionId,
      memberId,
      kind,
      dueKey,
      sentAt: new Date()
    });
    return doc;
  } catch (err) {
    if (err?.code === 11000) {
      return null;
    }
    throw err;
  }
};

export const attachEmailLogToReminder = async (reminderLogId, emailLogId) => {
  return ReminderLog.findByIdAndUpdate(
    reminderLogId,
    { $set: { emailLogId } },
    { new: true }
  ).lean();
};

export const existsReminderLog = async ({ subscriptionId, kind, dueKey }) => {
  const existing = await ReminderLog.exists({ subscriptionId, kind, dueKey });
  return Boolean(existing);
};
