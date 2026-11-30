import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../src/app.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  RefreshToken,
  PasswordResetToken,
  EmailLog
} from '../src/models/index.js';
import {
  setNotificationTransport,
  resetNotificationTransport,
  waitForEmailQueueIdle
} from '../src/services/notificationService.js';
import { hashRefreshToken } from '../src/utils/tokenHelper.js';
import { logger } from '../src/utils/logger.js';

let mongoServer;
let superAdminToken;
let clubAdminToken;
let activeUser;
let inactiveUser;

const setupUsersAndTokens = async () => {
  await User.deleteMany({});
  await Role.deleteMany({});
  await RefreshToken.deleteMany({});
  await PasswordResetToken.deleteMany({});
  await EmailLog.deleteMany({});

  await seedDatabase();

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

  const clubAdminRole = await Role.findOne({ name: 'Club Admin' });

  const createClubAdminRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      email: 'clubadmin.reset@ourclub.org',
      password: 'Password123!',
      roleId: clubAdminRole._id.toString()
    });
  activeUser = await User.findById(createClubAdminRes.body.data._id);

  const loginClubAdmin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'clubadmin.reset@ourclub.org', password: 'Password123!' });
  clubAdminToken = loginClubAdmin.body.data.accessToken;

  // Create deactivated user
  const createInactiveRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      email: 'inactive.reset@ourclub.org',
      password: 'Password123!',
      roleId: clubAdminRole._id.toString()
    });
  inactiveUser = await User.findById(createInactiveRes.body.data._id);
  inactiveUser.isActive = false;
  await inactiveUser.save();
};

describe('Phase 2 Task 14A: Email Foundation & Forgot Password', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
  }, 60000);

  afterAll(async () => {
    resetNotificationTransport();
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    resetNotificationTransport();
    await setupUsersAndTokens();
    delete process.env.MAIL_MODE;
    delete process.env.MAIL_TEST_REDIRECT;
  });

  it('returns 200 for active admin (trimmed, case-insensitive) and 404 for unknown or inactive emails without leaking links', async () => {
    const sentEmails = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'mock-1' };
      })
    });

    const logInfoSpy = vi.spyOn(logger, 'info');

    // 1. Existing active user (trimmed, case-insensitive)
    const resActive = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: '  ClubAdmin.Reset@ourclub.org  ' });

    // 2. Unknown email
    const resUnknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@ourclub.org' });

    // 3. Inactive / deactivated user
    const resInactive = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'inactive.reset@ourclub.org' });

    expect(resActive.status).toBe(200);
    expect(resActive.body.message).toBe('Password reset link sent. It expires in 30 minutes.');

    expect(resUnknown.status).toBe(404);
    expect(resUnknown.body.error.message).toBe('No admin account found with this email');

    expect(resInactive.status).toBe(404);
    expect(resInactive.body.error.message).toBe('No admin account found with this email');

    // Only the active user should receive exactly one email
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('clubadmin.reset@ourclub.org');
    expect(sentEmails[0].html).toContain('/admin/reset-password?token=');
    expect(sentEmails[0].text).toContain('/admin/reset-password?token=');

    const adminUrl = (process.env.ADMIN_URL || 'http://localhost:5173').replace(/\/$/, '');
    expect(sentEmails[0].text).toContain(`${adminUrl}/admin/reset-password?token=`);

    // Verify EmailLog has NO bodies and NO tokens/links
    const logs = await EmailLog.find({}).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('sent');
    expect(logs[0].type).toBe('PASSWORD_RESET');
    expect(JSON.stringify(logs[0])).not.toContain('reset-password?token=');

    // Verify logger never received tokens or reset links
    const loggedText = JSON.stringify(logInfoSpy.mock.calls);
    expect(loggedText).not.toContain('reset-password?token=');
    logInfoSpy.mockRestore();
  });

  it('enforces per-email rate limit (max 3 per hour)', async () => {
    setNotificationTransport({
      sendMail: vi.fn(async () => ({ messageId: 'mock' }))
    });

    const targetEmail = 'ratelimit.test@ourclub.org';
    for (let i = 0; i < 3; i++) {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: targetEmail });
      expect(res.status).toBe(404);
    }

    const fourthRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: targetEmail });
    expect(fourthRes.status).toBe(429);
    expect(fourthRes.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('enforces single-use tokens, revokes all refresh tokens, clears lockout, and does not auto-login', async () => {
    const sentEmails = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'mock' };
      })
    });

    // Lock the account and create an active refresh session
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'clubadmin.reset@ourclub.org', password: 'Password123!' });
    const cookies = loginRes.headers['set-cookie'];

    await User.findByIdAndUpdate(activeUser._id, {
      failedLoginAttempts: 5,
      lockoutUntil: new Date(Date.now() + 15 * 60 * 1000)
    });

    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'clubadmin.reset@ourclub.org' });
    await waitForEmailQueueIdle();

    expect(sentEmails).toHaveLength(1);
    const match = sentEmails[0].text.match(/token=([a-f0-9]+)/);
    expect(match).toBeTruthy();
    const rawToken = match[1];

    // Read-only validation endpoint checks token twice without consuming it
    const validateRes1 = await request(app)
      .post('/api/v1/auth/validate-reset-token')
      .send({ token: rawToken });
    expect(validateRes1.status).toBe(200);
    expect(validateRes1.body.data.valid).toBe(true);

    const validateRes2 = await request(app)
      .post('/api/v1/auth/validate-reset-token')
      .send({ token: rawToken });
    expect(validateRes2.status).toBe(200);

    // Reset password with token
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password-with-token')
      .send({
        token: rawToken,
        newPassword: 'BrandNewStrongPassword!99'
      });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data).toBeUndefined();
    expect(resetRes.headers['set-cookie']).toBeUndefined(); // Does NOT log user in

    // Lockout cleared and sessions revoked
    const refreshedUser = await User.findById(activeUser._id);
    expect(refreshedUser.failedLoginAttempts).toBe(0);
    expect(refreshedUser.lockoutUntil).toBeNull();

    const remainingSessions = await RefreshToken.countDocuments({ userId: activeUser._id });
    expect(remainingSessions).toBe(0);

    const refreshAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies);
    expect(refreshAttempt.status).toBe(401);

    // Reusing the same token fails with generic 400
    const reuseRes = await request(app)
      .post('/api/v1/auth/reset-password-with-token')
      .send({
        token: rawToken,
        newPassword: 'AnotherStrongPassword!88'
      });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.error.code).toBe('INVALID_RESET_TOKEN');

    // User can sign in with the new password
    const newLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'clubadmin.reset@ourclub.org', password: 'BrandNewStrongPassword!99' });
    expect(newLoginRes.status).toBe(200);
  });

  it('rejects expired tokens and invalidates earlier unused tokens when a new request arrives', async () => {
    const sentEmails = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'mock' };
      })
    });

    const clubAdminRole = await Role.findOne({ name: 'Club Admin' });

    const u4 = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        email: 'clubadmin.invalidates@ourclub.org',
        password: 'Password123!',
        roleId: clubAdminRole._id.toString()
      });
    expect(u4.status).toBe(201);

    // First request
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'clubadmin.invalidates@ourclub.org' });
    await waitForEmailQueueIdle();
    const firstToken = sentEmails[0].text.match(/token=([a-f0-9]+)/)[1];

    // Second request invalidates first token
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'clubadmin.invalidates@ourclub.org' });
    await waitForEmailQueueIdle();
    const secondToken = sentEmails[1].text.match(/token=([a-f0-9]+)/)[1];

    const firstAttempt = await request(app)
      .post('/api/v1/auth/reset-password-with-token')
      .send({ token: firstToken, newPassword: 'ValidPassword123!' });
    expect(firstAttempt.status).toBe(400);
    expect(firstAttempt.body.error.code).toBe('INVALID_RESET_TOKEN');

    // Force-expire the second token
    await PasswordResetToken.updateOne(
      { tokenHash: hashRefreshToken(secondToken) },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );

    const expiredAttempt = await request(app)
      .post('/api/v1/auth/reset-password-with-token')
      .send({ token: secondToken, newPassword: 'ValidPassword123!' });
    expect(expiredAttempt.status).toBe(400);
    expect(expiredAttempt.body.error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('returns 500 and logs failed EmailLog when forgot-password email delivery fails', async () => {
    setNotificationTransport({
      sendMail: vi.fn(async () => {
        throw new Error('SMTP failure https://secret-should-be-redacted');
      })
    });

    const clubAdminRole = await Role.findOne({ name: 'Club Admin' });
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        email: 'clubadmin.retry@ourclub.org',
        password: 'Password123!',
        roleId: clubAdminRole._id.toString()
      });

    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'clubadmin.retry@ourclub.org' });

    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Could not send email. Please try again.');

    const logs = await EmailLog.find({}).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('failed');
    expect(logs[0].errorSummary).toContain('[URL_REDACTED]');
  });

  it('retries background queued test emails with backoff on temporary failure', async () => {
    let callCount = 0;
    setNotificationTransport({
      sendMail: vi.fn(async () => {
        callCount += 1;
        if (callCount < 2) {
          throw new Error('Temporary SMTP failure');
        }
        return { messageId: 'recovered-on-retry' };
      })
    });

    const res = await request(app)
      .post('/api/v1/settings/email/test')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    await waitForEmailQueueIdle(2000);

    expect(callCount).toBe(2);
    const logs = await EmailLog.find({}).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('sent');
    expect(logs[0].attempts).toBe(2);
  });

  it('restricts GET /settings/email and POST /settings/email/test to settings:update (Super Admin)', async () => {
    const sentEmails = [];
    setNotificationTransport({
      sendMail: vi.fn(async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'test-email-1' };
      })
    });

    // Club Admin has settings:read, NOT settings:update -> 403
    const clubAdminGet = await request(app)
      .get('/api/v1/settings/email')
      .set('Authorization', `Bearer ${clubAdminToken}`);
    expect(clubAdminGet.status).toBe(403);

    const clubAdminPost = await request(app)
      .post('/api/v1/settings/email/test')
      .set('Authorization', `Bearer ${clubAdminToken}`);
    expect(clubAdminPost.status).toBe(403);

    // Super Admin succeeds
    const superPost = await request(app)
      .post('/api/v1/settings/email/test')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superPost.status).toBe(200);

    await waitForEmailQueueIdle();
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe(process.env.SUPER_ADMIN_EMAIL || 'admin@ourclub.org');

    const superGet = await request(app)
      .get('/api/v1/settings/email')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superGet.status).toBe(200);
    expect(superGet.body.data.summary.sent).toBeGreaterThanOrEqual(1);
    expect(superGet.body.data.recentLogs[0].type).toBe('TEST_EMAIL');
  });
});
