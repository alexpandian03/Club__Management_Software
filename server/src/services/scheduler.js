import cron from 'node-cron';
import { runDueAndExpiryReminders } from './reminderService.js';
import { logger } from '../utils/logger.js';

let dailyReminderTask = null;

/**
 * Starts the daily 09:00 Asia/Kolkata reminder scheduler.
 * Single-instance only: runs ONLY when ENABLE_SCHEDULER=true.
 */
export const startScheduler = () => {
  if (process.env.ENABLE_SCHEDULER !== 'true') {
    logger.info('Reminder scheduler disabled (ENABLE_SCHEDULER is not true).');
    return null;
  }

  if (dailyReminderTask) {
    return dailyReminderTask;
  }

  dailyReminderTask = cron.schedule(
    '0 9 * * *',
    async () => {
      try {
        await runDueAndExpiryReminders({ dryRun: false, source: 'scheduler' });
      } catch (err) {
        logger.error({ err: err?.message || 'Scheduler error' }, 'Scheduled reminder run failed');
      }
    },
    {
      timezone: 'Asia/Kolkata'
    }
  );

  logger.info('Reminder scheduler started (daily 09:00 Asia/Kolkata).');
  return dailyReminderTask;
};

export const stopScheduler = () => {
  if (dailyReminderTask) {
    dailyReminderTask.stop();
    dailyReminderTask = null;
  }
};
