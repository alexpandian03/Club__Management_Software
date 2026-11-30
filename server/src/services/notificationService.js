import nodemailer from 'nodemailer';
import mongoose from 'mongoose';
import { getClub } from '../dal/services/clubService.js';
import { createEmailLog, updateEmailLogById } from '../dal/repositories/emailLogRepository.js';
import {
  buildPasswordResetEmail,
  buildTestEmail,
  buildReceiptEmail,
  buildPaymentReversalEmail,
  buildReminderEmail,
  buildEnquiryAlertEmail
} from './emailTemplates.js';
import { logger } from '../utils/logger.js';

const MAX_ATTEMPTS = 3;
const BATCH_SIZE = 5;

let customTransport = null;
let cachedSmtpTransport = null;
let cachedSmtpKey = '';
let isProcessing = false;
const pendingQueue = [];
const mockSentEmails = [];

export const isTestEnvironment = () => {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
};

export const getMockSentEmails = () => [...mockSentEmails];

export const clearMockSentEmails = () => {
  mockSentEmails.length = 0;
};

const defaultMockTransport = {
  sendMail: async (mail) => {
    mockSentEmails.push(mail);
    return { messageId: `mock-${mockSentEmails.length}` };
  }
};

export const getSmtpConfigStatus = () => {
  if (isTestEnvironment()) {
    return {
      configured: false,
      host: '',
      port: 587,
      from: 'noreply@test.local'
    };
  }

  const host = process.env.MAIL_HOST?.trim() || '';
  const port = parseInt(process.env.MAIL_PORT, 10) || 587;
  const user = process.env.MAIL_USER?.trim() || '';
  const pass = process.env.MAIL_PASS?.trim() || '';
  const from = process.env.MAIL_FROM?.trim() || user || 'noreply@club.local';

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    from
  };
};

export const getMailSafetyConfig = () => {
  const rawMode = process.env.MAIL_MODE?.trim().toLowerCase();
  const mode = rawMode === 'live'
    ? 'live'
    : rawMode === 'test'
    ? 'test'
    : process.env.NODE_ENV === 'production'
    ? 'live'
    : 'test';

  const redirectAddress = process.env.MAIL_TEST_REDIRECT?.trim() || '';
  return { mode, redirectAddress };
};

const applyMailSafetyRouting = ({ to, subject, hasMockTransport }) => {
  const { mode, redirectAddress } = getMailSafetyConfig();
  if (mode === 'live' && !isTestEnvironment()) {
    return { skip: false, to, subject };
  }

  if (redirectAddress) {
    return {
      skip: false,
      to: redirectAddress,
      subject: `[TEST for ${to}] ${subject}`
    };
  }

  if (hasMockTransport) {
    return { skip: false, to, subject };
  }

  return {
    skip: true,
    reason: 'Skipped (MAIL_TEST_REDIRECT not configured in test mode)'
  };
};

export const setNotificationTransport = (transport) => {
  customTransport = transport;
};

export const resetNotificationTransport = () => {
  customTransport = null;
  cachedSmtpTransport = null;
  cachedSmtpKey = '';
  pendingQueue.length = 0;
  mockSentEmails.length = 0;
};

/**
 * Single factory for creating a real Nodemailer SMTP transport.
 * Hard-guarded to throw if ever invoked while NODE_ENV === 'test' or under Vitest.
 */
export const createRealSmtpTransport = () => {
  if (isTestEnvironment()) {
    const err = new Error(
      'REAL_SMTP_FORBIDDEN_IN_TEST: Real SMTP transport cannot be instantiated or used when NODE_ENV=test or under Vitest.'
    );
    err.code = 'REAL_SMTP_FORBIDDEN_IN_TEST';
    throw err;
  }

  const { configured, host, port } = getSmtpConfigStatus();
  const user = process.env.MAIL_USER?.trim() || '';
  const pass = process.env.MAIL_PASS?.trim() || '';

  if (!configured) {
    return null;
  }

  const configKey = `${host}:${port}:${user}`;
  if (cachedSmtpTransport && cachedSmtpKey === configKey) {
    return cachedSmtpTransport;
  }

  cachedSmtpTransport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
  cachedSmtpKey = configKey;
  return cachedSmtpTransport;
};

const getTransport = () => {
  if (customTransport) return customTransport;
  if (isTestEnvironment()) return defaultMockTransport;
  return createRealSmtpTransport();
};

const sanitizeErrorSummary = (err) => {
  const raw = err?.message ? String(err.message) : 'Email delivery failed';
  // Strip any URLs or query strings so tokens/links can never enter EmailLog
  return raw.replace(/https?:\/\/\S+/gi, '[URL_REDACTED]').slice(0, 450);
};

const renderEmailByType = async (type, templateData) => {
  const club = await getClub();
  if (type === 'PASSWORD_RESET') {
    return buildPasswordResetEmail({
      club,
      resetLink: templateData.resetLink,
      expiresMinutes: templateData.expiresMinutes || 30
    });
  }
  if (type === 'TEST_EMAIL') {
    return buildTestEmail({ club });
  }
  if (type === 'RECEIPT') {
    return buildReceiptEmail({ club, receipt: templateData.receipt });
  }
  if (type === 'PAYMENT_REVERSAL') {
    return buildPaymentReversalEmail({ club, reversal: templateData.reversal });
  }
  if (type === 'SUBSCRIPTION_REMINDER') {
    return buildReminderEmail({
      club,
      reminder: templateData.reminder,
      unsubscribeUrl: templateData.unsubscribeUrl
    });
  }
  if (type === 'ENQUIRY_ALERT') {
    return buildEnquiryAlertEmail({
      club,
      enquirySummary: templateData.enquirySummary,
      adminEnquiriesUrl: templateData.adminEnquiriesUrl,
      extraCount: templateData.extraCount || 0
    });
  }
  throw new Error(`Unknown email template type: ${type}`);
};

const getBackoffDelayMs = (attempt) => {
  if (process.env.NODE_ENV === 'test') {
    return 10 * attempt;
  }
  return 1000 * Math.pow(2, attempt);
};

const safeUpdateEmailLog = async (id, data) => {
  if (mongoose.connection.readyState !== 1) return null;
  try {
    return await updateEmailLogById(id, data);
  } catch {
    return null;
  }
};

const deliverJob = async (job) => {
  if (mongoose.connection.readyState !== 1) return;
  const nextAttempt = job.attempts + 1;
  try {
    const transport = getTransport();
    const { from } = getSmtpConfigStatus();
    const { subject, html, text } = await renderEmailByType(job.type, job.templateData);

    if (!transport) {
      // Development / unconfigured fallback: log that an email would be sent, NEVER log links/tokens
      logger.info({ emailLogId: String(job.emailLogId), type: job.type }, 'Mail transport not configured; email would be sent');
      await safeUpdateEmailLog(job.emailLogId, {
        status: 'sent',
        attempts: nextAttempt,
        sentAt: new Date(),
        errorSummary: 'Skipped (MAIL_HOST not configured)'
      });
      return;
    }

    const routed = applyMailSafetyRouting({
      to: job.to,
      subject,
      hasMockTransport: Boolean(customTransport) || isTestEnvironment()
    });

    if (routed.skip) {
      logger.info({ emailLogId: String(job.emailLogId), type: job.type }, routed.reason);
      await safeUpdateEmailLog(job.emailLogId, {
        status: 'sent',
        attempts: nextAttempt,
        sentAt: new Date(),
        errorSummary: routed.reason
      });
      return;
    }

    await transport.sendMail({
      from,
      to: routed.to,
      subject: routed.subject,
      html,
      text
    });

    await safeUpdateEmailLog(job.emailLogId, {
      status: 'sent',
      attempts: nextAttempt,
      sentAt: new Date(),
      errorSummary: ''
    });
  } catch (err) {
    const errorSummary = sanitizeErrorSummary(err);
    job.attempts = nextAttempt;

    if (nextAttempt < MAX_ATTEMPTS) {
      await safeUpdateEmailLog(job.emailLogId, {
        status: 'queued',
        attempts: nextAttempt,
        errorSummary
      });
      const delay = getBackoffDelayMs(nextAttempt);
      setTimeout(() => {
        if (mongoose.connection.readyState !== 1) return;
        pendingQueue.push(job);
        void processEmailQueue();
      }, delay);
    } else {
      logger.error({ emailLogId: String(job.emailLogId), type: job.type, attempts: nextAttempt }, 'Email delivery permanently failed');
      await safeUpdateEmailLog(job.emailLogId, {
        status: 'failed',
        attempts: nextAttempt,
        errorSummary
      });
    }
  }
};

export const processEmailQueue = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    while (pendingQueue.length > 0) {
      const batch = pendingQueue.splice(0, BATCH_SIZE);
      await Promise.all(batch.map((job) => deliverJob(job)));
    }
  } finally {
    isProcessing = false;
  }
};

/**
 * Enqueues an email into the single-instance background outbox.
 * Never stores message bodies or tokens in EmailLog, and never fails the caller on transport error.
 */
export const enqueueEmail = async ({
  type,
  to,
  recipientUserId = null,
  recipientMemberId = null,
  templateData = {}
}) => {
  const emailLog = await createEmailLog({
    type,
    recipientUserId,
    recipientMemberId
  });

  pendingQueue.push({
    emailLogId: emailLog._id,
    type,
    to,
    templateData,
    attempts: 0
  });

  setImmediate(() => {
    void processEmailQueue();
  });

  return emailLog;
};

/**
 * Delivers an email immediately and records its status in EmailLog.
 * Throws if transport delivery fails so callers can surface a 500 error.
 */
export const sendEmailNow = async ({
  type,
  to,
  recipientUserId = null,
  recipientMemberId = null,
  templateData = {}
}) => {
  const emailLog = await createEmailLog({
    type,
    recipientUserId,
    recipientMemberId
  });

  try {
    const transport = getTransport();
    const { from } = getSmtpConfigStatus();
    const { subject, html, text } = await renderEmailByType(type, templateData);

    if (!transport) {
      logger.info({ emailLogId: String(emailLog._id), type }, 'Mail transport not configured; email would be sent');
      await updateEmailLogById(emailLog._id, {
        status: 'sent',
        attempts: 1,
        sentAt: new Date(),
        errorSummary: 'Skipped (MAIL_HOST not configured)'
      });
      return emailLog;
    }

    const routed = applyMailSafetyRouting({
      to,
      subject,
      hasMockTransport: Boolean(customTransport) || isTestEnvironment()
    });

    if (routed.skip) {
      logger.info({ emailLogId: String(emailLog._id), type }, routed.reason);
      await updateEmailLogById(emailLog._id, {
        status: 'sent',
        attempts: 1,
        sentAt: new Date(),
        errorSummary: routed.reason
      });
      return emailLog;
    }

    await transport.sendMail({
      from,
      to: routed.to,
      subject: routed.subject,
      html,
      text
    });

    await updateEmailLogById(emailLog._id, {
      status: 'sent',
      attempts: 1,
      sentAt: new Date(),
      errorSummary: ''
    });

    return emailLog;
  } catch (err) {
    const errorSummary = sanitizeErrorSummary(err);
    logger.error({ emailLogId: String(emailLog._id), type }, 'Email delivery failed');
    await updateEmailLogById(emailLog._id, {
      status: 'failed',
      attempts: 1,
      errorSummary
    });
    throw err;
  }
};

/**
 * Helper for tests to wait until queued + retry jobs finish processing.
 */
export const waitForEmailQueueIdle = async (timeoutMs = 2000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (!isProcessing && pendingQueue.length === 0) {
      await new Promise((r) => setTimeout(r, 25));
      if (!isProcessing && pendingQueue.length === 0) {
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 15));
  }
};
