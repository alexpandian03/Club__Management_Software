import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../src/app.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  SubscriptionPlan,
  Subscription,
  Payment,
  EmailLog,
  ReminderLog,
  ClubSettings
} from '../src/models/index.js';
import {
  setNotificationTransport,
  resetNotificationTransport,
  waitForEmailQueueIdle,
  createRealSmtpTransport,
  getSmtpConfigStatus,
  getMockSentEmails
} from '../src/services/notificationService.js';
import { validateEnvSecurity } from '../src/config/envValidator.js';
import { runDueAndExpiryReminders, getIstDateKey } from '../src/services/reminderService.js';
import { createUnsubscribeToken } from '../src/utils/unsubscribeToken.js';
import { resetEnquiryAlertLimiterState } from '../src/dal/services/publicService.js';

let mongoServer;
let superAdminToken;
let accountsManagerToken;
let clubAdminToken;
let activeMember;
let noEmailMember;
let optedOutMember;
let deactivatedMember;
let testPlan;

const setupFixture = async () => {
  process.env.SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'admin@ourclub.org';
  process.env.SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!';
  process.env.REFRESH_TOKEN_PEPPER =
    process.env.REFRESH_TOKEN_PEPPER || 'test_refresh_token_pepper_min_32_characters';
  await Promise.all([
    User.deleteMany({}),
    Role.deleteMany({}),
    Member.deleteMany({}),
    SubscriptionPlan.deleteMany({}),
    Subscription.deleteMany({}),
    Payment.collection.deleteMany({}),
    EmailLog.deleteMany({}),
    ReminderLog.deleteMany({}),
    ClubSettings.deleteMany({})
  ]);

  await seedDatabase();
  resetEnquiryAlertLimiterState();

  const superAdmin = await User.findOne({ email: process.env.SUPER_ADMIN_EMAIL || 'admin@ourclub.org' });
  superAdmin.mustChangePassword = false;
  await superAdmin.save();

  const loginSuper = await request(app)
    .post('/api/v1/auth/login')
    .send({
      email: superAdmin.email,
      password: process.env.SUPER_ADMIN_PASSWORD || 'change_this_temporary_password'
    });
  superAdminToken = loginSuper.body.data.accessToken;

  const accountsRole = await Role.findOne({ name: 'Accounts Manager' });
  const clubAdminRole = await Role.findOne({ name: 'Club Admin' });

  await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ email: 'accounts@ourclub.org', password: 'Password123!', roleId: accountsRole._id.toString() });
  const loginAccounts = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'accounts@ourclub.org', password: 'Password123!' });
  accountsManagerToken = loginAccounts.body.data.accessToken;

  await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ email: 'clubadmin@ourclub.org', password: 'Password123!', roleId: clubAdminRole._id.toString() });
  const loginClub = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'clubadmin@ourclub.org', password: 'Password123!' });
  clubAdminToken = loginClub.body.data.accessToken;

  activeMember = await Member.create({
    firstName: 'Asha',
    lastName: 'Rao',
    phone: '9876543210',
    email: 'asha.rao@example.com',
    status: 'Active',
    emailOptOut: false
  });

  noEmailMember = await Member.create({
    firstName: 'Bala',
    lastName: 'Nair',
    phone: '9876543211',
    email: null,
    status: 'Active'
  });

  optedOutMember = await Member.create({
    firstName: 'Chitra',
    lastName: 'Menon',
    phone: '9876543212',
    email: 'chitra@example.com',
    status: 'Active',
    emailOptOut: true
  });

  deactivatedMember = await Member.create({
    firstName: 'Dev',
    lastName: 'Kumar',
    phone: '9876543213',
    email: 'dev@example.com',
    status: 'Deactivated'
  });

  testPlan = await SubscriptionPlan.create({
    title: 'Annual Membership 2026',
    amountPayable: 1000000, // ₹ 10,000
    cycle: 'Annual',
    isActive: true
  });
};

describe('Phase 2 Task 14B: Receipts, Reminders & Enquiry Alerts', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    delete process.env.MAIL_MODE;
    delete process.env.MAIL_TEST_REDIRECT;
    resetNotificationTransport();
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    delete process.env.MAIL_MODE;
    delete process.env.MAIL_TEST_REDIRECT;
    resetNotificationTransport();
    await setupFixture();
  });

  it('redirects all emails to MAIL_TEST_REDIRECT in test mode and sends normally in live mode', async () => {
    const sent = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sent.push(mail);
        return { messageId: 'm1' };
      })
    });

    const sub = await Subscription.create({
      memberId: activeMember._id,
      planId: testPlan._id,
      title: testPlan.title,
      fiscalYear: '2026',
      amountPayable: 1000000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      dueDate: new Date('2026-06-01T00:00:00.000Z')
    });

    process.env.MAIL_MODE = 'test';
    process.env.MAIL_TEST_REDIRECT = 'sink@ourclub.org';

    await request(app)
      .post(`/api/v1/subscriptions/${sub._id}/payments`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ amount: 500000, paymentMode: 'UPI', reference: 'TXN1' });

    await waitForEmailQueueIdle();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('sink@ourclub.org');
    expect(sent[0].subject).toContain('[TEST for asha.rao@example.com]');

    // Without MAIL_TEST_REDIRECT in test mock mode, mock records original recipient
    delete process.env.MAIL_TEST_REDIRECT;
    await request(app)
      .post(`/api/v1/subscriptions/${sub._id}/payments`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ amount: 500000, paymentMode: 'Cash' });

    await waitForEmailQueueIdle();
    expect(sent).toHaveLength(2);
    expect(sent[1].to).toBe('asha.rao@example.com');
    expect(sent[1].subject).not.toContain('[TEST for');
  });

  it('hard-blocks real SMTP transport in test mode, refuses MAIL_MODE=live outside production, uses getClub().clubName, and omits List-Unsubscribe on receipts', async () => {
    process.env.MAIL_HOST = 'smtp.real-host.example';
    process.env.MAIL_USER = 'realuser';
    process.env.MAIL_PASS = 'realpass';

    expect(() => createRealSmtpTransport()).toThrow(/REAL_SMTP_FORBIDDEN_IN_TEST/);
    expect(getSmtpConfigStatus().configured).toBe(false);
    expect(getSmtpConfigStatus().host).toBe('');

    process.env.MAIL_MODE = 'live';
    expect(() => validateEnvSecurity({ isProduction: false })).toThrow(/MAIL_MODE=live is forbidden/);
    delete process.env.MAIL_MODE;
    delete process.env.MAIL_HOST;
    delete process.env.MAIL_USER;
    delete process.env.MAIL_PASS;

    // Built-in in-memory mock records emails when no custom transport is set
    await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ clubName: 'ROTARY CLUB' });
    const sub = await Subscription.create({
      memberId: activeMember._id,
      planId: testPlan._id,
      title: testPlan.title,
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      dueDate: new Date('2026-06-01T00:00:00.000Z')
    });

    const payRes = await request(app)
      .post(`/api/v1/subscriptions/${sub._id}/payments`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ amount: 200000, paymentMode: 'UPI' });
    expect(payRes.status).toBe(201);
    await waitForEmailQueueIdle();

    const mockMails = getMockSentEmails();
    expect(mockMails).toHaveLength(1);
    expect(mockMails[0].subject).toContain('ROTARY CLUB');
    expect(mockMails[0].subject).not.toContain('CHANGE ME CLUB NAME');
    expect(mockMails[0].html).toContain('ROTARY CLUB');
    expect(mockMails[0].headers?.['List-Unsubscribe']).toBeUndefined();
    expect(mockMails[0].html).not.toContain('/unsubscribe');
    expect(mockMails[0].text).not.toContain('/unsubscribe');
  });

  it('queues receipt email after commit without bank details, isolates send failures, queues reversal notice, and enforces resend permissions', async () => {
    const sent = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sent.push(mail);
        throw new Error('Simulated SMTP outage');
      })
    });

    await ClubSettings.updateOne(
      {},
      { $set: { 'bankDetails.accountNumber': '999988887777', 'bankDetails.ifscCode': 'HDFC0001234' } }
    );

    const sub = await Subscription.create({
      memberId: activeMember._id,
      planId: testPlan._id,
      title: testPlan.title,
      fiscalYear: '2026',
      amountPayable: 1000000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      dueDate: new Date('2026-06-01T00:00:00.000Z')
    });

    // Failing email must NOT roll back or fail the payment
    const payRes = await request(app)
      .post(`/api/v1/subscriptions/${sub._id}/payments`)
      .set('Authorization', `Bearer ${accountsManagerToken}`)
      .send({ amount: 400000, paymentMode: 'UPI', reference: 'UPI-999' });

    expect(payRes.status).toBe(201);
    const paymentId = payRes.body.data.payment._id;
    await waitForEmailQueueIdle(2000);
    expect(sent[0].html).toContain('4,000');
    expect(sent[0].html).not.toContain('999988887777');
    expect(sent[0].html).not.toContain('HDFC0001234');

    // Switch to working transport for resend & reversal tests
    const delivered = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        delivered.push(mail);
        return { messageId: 'ok' };
      })
    });

    // Club Admin cannot resend receipt email (403)
    const clubResend = await request(app)
      .post(`/api/v1/payments/${paymentId}/resend-receipt`)
      .set('Authorization', `Bearer ${clubAdminToken}`);
    expect(clubResend.status).toBe(403);

    // Accounts Manager can resend receipt email (200)
    const acctResend = await request(app)
      .post(`/api/v1/payments/${paymentId}/resend-receipt`)
      .set('Authorization', `Bearer ${accountsManagerToken}`);
    expect(acctResend.status).toBe(200);
    await waitForEmailQueueIdle();
    expect(delivered).toHaveLength(1);
    expect(delivered[0].text).toContain('Balance Remaining: ₹ 6,000');

    // Member without email -> 400 "No email on file"
    const subNoEmail = await Subscription.create({
      memberId: noEmailMember._id,
      planId: testPlan._id,
      title: testPlan.title,
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T23:59:59.000Z'),
      dueDate: new Date('2026-06-01T00:00:00.000Z')
    });
    const noEmailPay = await request(app)
      .post(`/api/v1/subscriptions/${subNoEmail._id}/payments`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ amount: 100000, paymentMode: 'Cash' });
    expect(noEmailPay.status).toBe(201);

    const noEmailResend = await request(app)
      .post(`/api/v1/payments/${noEmailPay.body.data.payment._id}/resend-receipt`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(noEmailResend.status).toBe(400);
    expect(noEmailResend.body.error.message).toBe('No email on file');

    // Reversal queues reversal notice
    const revRes = await request(app)
      .post(`/api/v1/payments/${paymentId}/reverse`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'Cheque returned' });
    expect(revRes.status).toBe(200);
    await waitForEmailQueueIdle();
    expect(delivered).toHaveLength(2);
    expect(delivered[1].subject).toContain('Payment Reversed');
    expect(delivered[1].text).toContain('Cheque returned');
  });

  it('fires reminders on exact Asia/Kolkata date, skips ineligible/opted-out, deduplicates, never backfills, and supports dry-run & unsubscribe', async () => {
    const sent = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sent.push(mail);
        return { messageId: 'rem' };
      })
    });

    // Boundary check: 08:59 IST vs 09:00 IST on 2026-11-26
    expect(getIstDateKey('2026-11-26T03:29:00.000Z')).toBe('2026-11-26');
    expect(getIstDateKey('2026-11-26T03:30:00.000Z')).toBe('2026-11-26');

    const now = new Date('2026-11-26T03:30:00.000Z'); // 09:00 IST on 2026-11-26

    // 1. DUE_TODAY (dueDate = 2026-11-26) -> eligible
    await Subscription.create({
      memberId: activeMember._id,
      planId: testPlan._id,
      title: 'Due Today Plan',
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      dueDate: new Date('2026-11-26T00:00:00.000Z')
    });

    // 2. Fully paid (using a separate plan due to unique memberId+planId index) -> skipped
    const paidPlan = await SubscriptionPlan.create({
      title: 'Paid Plan',
      amountPayable: 500000,
      cycle: 'Annual',
      isActive: true
    });
    await Subscription.create({
      memberId: activeMember._id,
      planId: paidPlan._id,
      title: 'Paid Plan',
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 500000,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      dueDate: new Date('2026-11-26T00:00:00.000Z')
    });

    // 3. Opted-out -> skipped
    await Subscription.create({
      memberId: optedOutMember._id,
      planId: testPlan._id,
      title: 'Opted Out Plan',
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      dueDate: new Date('2026-11-26T00:00:00.000Z')
    });

    // 4. Deactivated -> skipped
    await Subscription.create({
      memberId: deactivatedMember._id,
      planId: testPlan._id,
      title: 'Deactivated Plan',
      fiscalYear: '2026',
      amountPayable: 500000,
      amountPaid: 0,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      dueDate: new Date('2026-11-26T00:00:00.000Z')
    });

    // Dry run: sends nothing, reports accurate counts
    const dryRes = await runDueAndExpiryReminders({ dryRun: true, now });
    expect(dryRes.counts.DUE_TODAY).toBe(1);
    expect(dryRes.skipped.fullyPaid).toBe(1);
    expect(dryRes.skipped.optedOut).toBe(1);
    expect(dryRes.skipped.deactivatedOrInactive).toBe(1);
    expect(sent).toHaveLength(0);
    expect(await ReminderLog.countDocuments({})).toBe(0);

    // Real run
    const realRes = await runDueAndExpiryReminders({ dryRun: false, now });
    await waitForEmailQueueIdle();
    expect(realRes.counts.DUE_TODAY).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain('/unsubscribe?token=');

    // Second run same day -> deduplicated
    const dupRes = await runDueAndExpiryReminders({ dryRun: false, now });
    await waitForEmailQueueIdle();
    expect(dupRes.counts.total).toBe(0);
    expect(dupRes.skipped.duplicate).toBe(1);
    expect(sent).toHaveLength(1);

    // Missed day check: running 2 days later does NOT backfill DUE_TODAY from 2026-11-26
    const laterRes = await runDueAndExpiryReminders({
      dryRun: false,
      now: new Date('2026-11-28T03:30:00.000Z')
    });
    expect(laterRes.counts.DUE_TODAY).toBe(0);

    // Signed unsubscribe link works; tampered token rejected
    const validToken = createUnsubscribeToken(activeMember._id);
    const unsubRes = await request(app)
      .post('/api/v1/public/unsubscribe')
      .send({ token: validToken });
    expect(unsubRes.status).toBe(200);
    const updatedMember = await Member.findById(activeMember._id);
    expect(updatedMember.emailOptOut).toBe(true);

    const tamperedRes = await request(app)
      .post('/api/v1/public/unsubscribe')
      .send({ token: `${validToken}tampered` });
    expect(tamperedRes.status).toBe(400);
  });

  it('queues escaped enquiry alerts for valid enquiries only and respects settings validation', async () => {
    const sent = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sent.push(mail);
        return { messageId: 'enq' };
      })
    });

    // Settings validation rejects > 5 enquiry emails or > 60 days
    const badSettings = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        enquiryNotificationEmails: ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com', 'f@x.com'],
        reminderSettings: { dueSoonDays: 61 }
      });
    expect(badSettings.status).toBe(400);

    // Configure 1 valid enquiry alert recipient
    const okSettings = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        enquiryNotificationEmails: ['alerts@ourclub.org'],
        reminderSettings: { dueSoonDays: 5 }
      });
    expect(okSettings.status).toBe(200);

    // Honeypot hit -> 200 but ZERO alert emails
    const hpRes = await request(app)
      .post('/api/v1/public/enquiry')
      .send({
        name: 'Bot',
        email: 'bot@spam.com',
        subject: 'Buy now',
        message: 'Spam',
        website_hp: 'http://spam.example'
      });
    expect(hpRes.status).toBe(200);
    await waitForEmailQueueIdle();
    expect(sent).toHaveLength(0);

    // Valid enquiry -> escapes HTML and queues 1 alert
    const enqRes = await request(app)
      .post('/api/v1/public/enquiry')
      .send({
        name: 'Kiran <script>alert(1)</script>',
        email: 'kiran@example.com',
        phone: '9988776655',
        subject: 'Membership Question',
        message: 'Hello & welcome!'
      });
    expect(enqRes.status).toBe(200);
    await waitForEmailQueueIdle();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('alerts@ourclub.org');
    expect(sent[0].html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(sent[0].html).not.toContain('<script>');
  });
});
