import { getEmailLogSummaryAndRecent } from '../repositories/emailLogRepository.js';
import { getSmtpConfigStatus, enqueueEmail } from '../../services/notificationService.js';

export const getEmailSettingsStatus = async () => {
  const smtp = getSmtpConfigStatus();
  const { summary, byType, recentLogs } = await getEmailLogSummaryAndRecent(20);

  return {
    configured: smtp.configured,
    mailHost: smtp.host ? smtp.host : null,
    mailPort: smtp.port,
    mailFrom: smtp.from,
    summary,
    byType,
    recentLogs
  };
};

export const triggerTestEmail = async (user) => {
  if (!user?.email) {
    const err = new Error('Current user account has no email address configured.');
    err.status = 400;
    err.code = 'EMAIL_REQUIRED';
    throw err;
  }

  const log = await enqueueEmail({
    type: 'TEST_EMAIL',
    to: user.email,
    recipientUserId: user._id,
    recipientMemberId: user.memberId || null
  });

  return {
    emailLogId: String(log._id),
    status: log.status
  };
};
