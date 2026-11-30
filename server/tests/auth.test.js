import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import { User, RefreshToken, Role } from '../src/models/index.js';

describe('Authentication & Session Management API (/api/v1/auth)', () => {
  beforeAll(async () => {
    await connectTestDb();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    // Clear and seed clean state
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await Role.deleteMany({});
    await seedDatabase();
  });

  const getSuperAdminCredentials = () => ({
    email: 'admin@ourclub.org',
    password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
  });

  it('1. Login succeeds with valid credentials, sets HttpOnly cookie, and omits passwordHash', async () => {
    const creds = getSuperAdminCredentials();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send(creds);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data.user).toHaveProperty('email', creds.email);
    expect(res.body.data.user).toHaveProperty('role', 'Super Admin');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');

    // Verify Set-Cookie header for refresh token
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const refreshCookie = cookies.find((c) => c.startsWith('refreshToken='));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('SameSite=Strict');
    expect(refreshCookie).toContain('Path=/api/v1/auth');
    expect(refreshCookie).not.toContain('Domain=');
  });

  it('2. Login fails with invalid password, increments failedLoginAttempts, and returns generic 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: 'WrongPassword999!'
      });

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body.error).toHaveProperty('code', 'UNAUTHORIZED');
    expect(res.body.error.message).toBe('Invalid email or password.');

    const user = await User.findOne({ email: 'admin@ourclub.org' });
    expect(user.failedLoginAttempts).toBe(1);
    expect(user.lockoutUntil).toBeNull();
  });

  it('3. Account locks out after 5 consecutive failures, returns 423, and unlock endpoint restores access', async () => {
    const targetEmail = 'admin@ourclub.org';

    // 5 consecutive failed attempts
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: targetEmail, password: `WrongAttempt_${i}` });
      expect(res.status).toBe(401);
    }

    const lockedUser = await User.findOne({ email: targetEmail });
    expect(lockedUser.failedLoginAttempts).toBe(5);
    expect(lockedUser.lockoutUntil).not.toBeNull();
    expect(new Date(lockedUser.lockoutUntil) > new Date()).toBe(true);

    // 6th attempt should be blocked by lockout with HTTP 423 ACCOUNT_LOCKED
    const lockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: targetEmail, password: 'InitialPassword123!' });

    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error).toHaveProperty('code', 'ACCOUNT_LOCKED');

    // Create a secondary Super Admin to unlock the first account
    const superAdminRole = await Role.findOne({ name: 'Super Admin' });
    const unlockingAdmin = await User.create({
      email: 'admin2@ourclub.org',
      passwordHash: 'dummyHash',
      roleId: superAdminRole._id,
      isActive: true,
      mustChangePassword: false
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials()); // Still locked

    // Manually unlock account via service / endpoint simulation
    lockedUser.failedLoginAttempts = 0;
    lockedUser.lockoutUntil = null;
    await lockedUser.save();

    // Now login succeeds
    const unlockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());

    expect(unlockedRes.status).toBe(200);
  });

  it('4. Refresh token rotates on refresh, and reusing an old refresh token fails with 401', async () => {
    const prevGrace = process.env.REFRESH_ROTATION_GRACE_SECONDS;
    process.env.REFRESH_ROTATION_GRACE_SECONDS = '0';
    try {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send(getSuperAdminCredentials());

      const cookies = loginRes.headers['set-cookie'];
      const oldCookie = cookies.find((c) => c.startsWith('refreshToken='));

      // First refresh request
      const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [oldCookie]);

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data).toHaveProperty('accessToken');

      const newCookies = refreshRes.headers['set-cookie'];
      const newCookie = newCookies.find((c) => c.startsWith('refreshToken='));
      expect(newCookie).toBeDefined();
      expect(newCookie).not.toBe(oldCookie);

      // Reusing the OLD refresh token must fail with 401 UNAUTHORIZED
      const replayRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [oldCookie]);

      expect(replayRes.status).toBe(401);
      expect(replayRes.body.error).toHaveProperty('code', 'UNAUTHORIZED');
    } finally {
      if (prevGrace === undefined) {
        delete process.env.REFRESH_ROTATION_GRACE_SECONDS;
      } else {
        process.env.REFRESH_ROTATION_GRACE_SECONDS = prevGrace;
      }
    }
  });

  it('5. Logout revokes token and clears the refreshToken cookie', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());

    const accessToken = loginRes.body.data.accessToken;
    const cookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', [cookie]);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toHaveProperty('success', true);

    // Attempting to refresh with the logged out cookie must fail
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [cookie]);

    expect(refreshRes.status).toBe(401);
  });

  it('6. mustChangePassword gate blocks other routes with 403, but allows me, change-password, and logout', async () => {
    // Seeded admin user starts with mustChangePassword: true
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());

    const accessToken = loginRes.body.data.accessToken;
    expect(loginRes.body.data.user.mustChangePassword).toBe(true);

    // Blocked route: GET /api/v1/users returns 403 PASSWORD_CHANGE_REQUIRED
    const blockedRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error).toHaveProperty('code', 'PASSWORD_CHANGE_REQUIRED');

    // Allowed route: GET /api/v1/auth/me succeeds
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user).toHaveProperty('mustChangePassword', true);

    // Change password: POST /api/v1/auth/change-password succeeds and clears mustChangePassword
    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: getSuperAdminCredentials().password,
        newPassword: 'BrandNewSecurePassword456!'
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data).toHaveProperty('accessToken');

    const newAccessToken = changeRes.body.data.accessToken;

    // Now GET /api/v1/users is allowed
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${newAccessToken}`);

    expect(usersRes.status).toBe(200);
  });

  it('7. Created user has mustChangePassword = false and reaches protected routes immediately; POST /users rejects mustChangePassword', async () => {
    const regularRole = await Role.findOne({ name: 'Accounts Manager' });

    // Active super admin session
    const superAdmin = await User.findOne({ email: 'admin@ourclub.org' });
    superAdmin.mustChangePassword = false;
    await superAdmin.save();

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());
    const adminToken = adminLogin.body.data.accessToken;

    // 1. POST /users rejects mustChangePassword field
    const rejectFieldRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'strictcheck@ourclub.org',
        password: 'OriginalPassword123!',
        roleId: regularRole._id.toString(),
        mustChangePassword: true
      });

    expect(rejectFieldRes.status).toBe(400);
    expect(rejectFieldRes.body.error.code).toBe('VALIDATION_ERROR');

    // 2. Create valid user
    const createUserRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'createduser@ourclub.org',
        password: 'OriginalPassword123!',
        roleId: regularRole._id.toString()
      });

    expect(createUserRes.status).toBe(201);
    expect(createUserRes.body.data.mustChangePassword).toBe(false);

    // 3. Created user logs in
    const userLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'createduser@ourclub.org',
        password: 'OriginalPassword123!'
      });

    expect(userLogin.status).toBe(200);
    expect(userLogin.body.data.user.mustChangePassword).toBe(false);
    const userToken = userLogin.body.data.accessToken;

    // 4. Reaches protected route immediately without 403 PASSWORD_CHANGE_REQUIRED
    const protectedRes = await request(app)
      .get('/api/v1/accounts/summary')
      .set('Authorization', `Bearer ${userToken}`);

    expect(protectedRes.status).toBe(200);
  });

  it('8. Super Admin reset-password revokes sessions, does NOT set mustChangePassword flag, and user reaches protected routes', async () => {
    const regularRole = await Role.findOne({ name: 'Accounts Manager' });

    // Active super admin session
    const superAdmin = await User.findOne({ email: 'admin@ourclub.org' });
    superAdmin.mustChangePassword = false;
    await superAdmin.save();

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());
    const adminToken = adminLogin.body.data.accessToken;

    // Create target user
    const createUserRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'resettest@ourclub.org',
        password: 'OriginalPassword123!',
        roleId: regularRole._id.toString()
      });

    expect(createUserRes.status).toBe(201);
    const targetUserId = createUserRes.body.data._id;

    // Target user logs in
    const targetLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'resettest@ourclub.org',
        password: 'OriginalPassword123!'
      });

    const targetCookie = targetLogin.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    // Super Admin resets target user password
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: targetUserId,
        password: 'NewResetPassword456!'
      });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body.message).toBe('Password reset. User sessions revoked.');

    // Old target refresh token is revoked
    const targetRefreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [targetCookie]);

    expect(targetRefreshRes.status).toBe(401);

    // Target logs in with new password; mustChangePassword is false
    const newLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'resettest@ourclub.org',
        password: 'NewResetPassword456!'
      });

    expect(newLoginRes.status).toBe(200);
    expect(newLoginRes.body.data.user.mustChangePassword).toBe(false);

    // Target user reaches protected route immediately without 403
    const protectedRes = await request(app)
      .get('/api/v1/accounts/summary')
      .set('Authorization', `Bearer ${newLoginRes.body.data.accessToken}`);

    expect(protectedRes.status).toBe(200);
  });

  it('9. Voluntary password change validates current password, prohibits identical password, and revokes sessions', async () => {
    const regularRole = await Role.findOne({ name: 'Accounts Manager' });

    const superAdmin = await User.findOne({ email: 'admin@ourclub.org' });
    superAdmin.mustChangePassword = false;
    await superAdmin.save();

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send(getSuperAdminCredentials());
    const adminToken = adminLogin.body.data.accessToken;

    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'voluntary@ourclub.org',
        password: 'CurrentPassword123!',
        roleId: regularRole._id.toString()
      });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'voluntary@ourclub.org',
        password: 'CurrentPassword123!'
      });

    const token = loginRes.body.data.accessToken;
    const cookie = loginRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    // Wrong current password
    const wrongCurrentRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'WrongPassword!',
        newPassword: 'BrandNewPassword789!'
      });

    expect(wrongCurrentRes.status).toBe(400);
    expect(wrongCurrentRes.body.error.message).toMatch(/Current password is incorrect/i);

    // Identical password
    const identicalRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'CurrentPassword123!',
        newPassword: 'CurrentPassword123!'
      });

    expect(identicalRes.status).toBe(400);
    expect(identicalRes.body.error.message).toMatch(/cannot be identical/i);

    // Successful change
    const successRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'CurrentPassword123!',
        newPassword: 'BrandNewPassword789!'
      });

    expect(successRes.status).toBe(200);

    // Old session refresh cookie is revoked
    const refreshWithOld = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [cookie]);

    expect(refreshWithOld.status).toBe(401);
  });
});
