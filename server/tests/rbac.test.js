import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import { User, Role, RefreshToken } from '../src/models/index.js';
import { invalidateRoleCache } from '../src/dal/services/roleService.js';

describe('RBAC & User Administration API (/api/v1/users, /api/v1/roles)', () => {
  let superAdminToken = '';
  let superAdminId = '';
  let accountsManagerToken = '';
  let accountsManagerId = '';
  let superAdminRoleId = '';
  let accountsRoleId = '';

  beforeAll(async () => {
    await connectTestDb();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await Role.deleteMany({});
    invalidateRoleCache();
    await seedDatabase();

    const superAdminRole = await Role.findOne({ name: 'Super Admin' });
    const accountsRole = await Role.findOne({ name: 'Accounts Manager' });
    superAdminRoleId = superAdminRole._id.toString();
    accountsRoleId = accountsRole._id.toString();

    // Set Super Admin mustChangePassword = false for testing API operations
    const adminUser = await User.findOne({ email: 'admin@ourclub.org' });
    adminUser.mustChangePassword = false;
    await adminUser.save();
    superAdminId = adminUser._id.toString();

    // Login as Super Admin
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
      });
    superAdminToken = adminLoginRes.body.data.accessToken;

    // Create and login as Accounts Manager
    const acctRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        email: 'accounts@ourclub.org',
        password: 'Password123!',
        roleId: accountsRoleId
      });

    accountsManagerId = acctRes.body.data._id;

    // Clear mustChangePassword on accounts user
    const acctUser = await User.findById(accountsManagerId);
    acctUser.mustChangePassword = false;
    await acctUser.save();

    const acctLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'accounts@ourclub.org',
        password: 'Password123!'
      });
    accountsManagerToken = acctLoginRes.body.data.accessToken;
  });

  it('1. Returns 401 UNAUTHORIZED when no token is supplied to protected routes', async () => {
    const res = await request(app).get('/api/v1/users');

    expect(res.status).toBe(401);
    expect(res.body.error).toHaveProperty('code', 'UNAUTHORIZED');
  });

  it('2. Returns 403 FORBIDDEN when user lacks required permission string', async () => {
    // Accounts Manager does NOT have "users:read" or "users:manage"
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accountsManagerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toHaveProperty('code', 'FORBIDDEN');
  });

  it('3. Super Admin with wildcard "*" is granted access to all protected endpoints', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(usersRes.status).toBe(200);
    expect(usersRes.body).toHaveProperty('data');
    expect(Array.isArray(usersRes.body.data)).toBe(true);

    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body).toHaveProperty('data');
  });

  it('4. Role permission changes take effect immediately on next request without re-login', async () => {
    // Initially Accounts Manager cannot access GET /api/v1/users (403)
    const initialRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accountsManagerToken}`);
    expect(initialRes.status).toBe(403);

    // Super Admin grants "users:read" to Accounts Manager role
    const acctRole = await Role.findById(accountsRoleId);
    const updatedPermissions = [...acctRole.permissions, 'users:read'];

    const updateRoleRes = await request(app)
      .put(`/api/v1/roles/${accountsRoleId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: updatedPermissions });

    expect(updateRoleRes.status).toBe(200);

    // On the very next request using the SAME existing token, Accounts Manager can now read users!
    const subsequentRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accountsManagerToken}`);

    expect(subsequentRes.status).toBe(200);
    expect(subsequentRes.body).toHaveProperty('data');
  });

  it('5. Super Admin role is immutable and its permissions cannot be modified', async () => {
    const res = await request(app)
      .put(`/api/v1/roles/${superAdminRoleId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: ['users:read'] });

    expect(res.status).toBe(422);
    expect(res.body.error).toHaveProperty('code', 'IMMUTABLE_ROLE');
  });

  it('6. The last active Super Admin cannot be deactivated or demoted (CANNOT_DEACTIVATE_LAST_SUPER_ADMIN)', async () => {
    // Attempting to deactivate the only active Super Admin fails
    const deactRes = await request(app)
      .put(`/api/v1/users/${superAdminId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: false });

    expect(deactRes.status).toBe(422);
    expect(deactRes.body.error).toHaveProperty('code', 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN');

    // Attempting to demote the only active Super Admin to Accounts Manager fails
    const demoteRes = await request(app)
      .put(`/api/v1/users/${superAdminId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ roleId: accountsRoleId });

    expect(demoteRes.status).toBe(422);
    expect(demoteRes.body.error).toHaveProperty('code', 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN');

    // Create a SECOND active Super Admin
    const createSecondAdminRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        email: 'admin2@ourclub.org',
        password: 'Password123!',
        roleId: superAdminRoleId
      });

    expect(createSecondAdminRes.status).toBe(201);

    // Now deactivating the first Super Admin succeeds because another active Super Admin exists
    const deactSuccessRes = await request(app)
      .put(`/api/v1/users/${superAdminId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: false });

    expect(deactSuccessRes.status).toBe(200);
    expect(deactSuccessRes.body.data).toHaveProperty('isActive', false);
  });

  it('7. POST /api/v1/users/:id/unlock unlocks account and clears failed attempt counters', async () => {
    // Simulate target user lockout
    const targetUser = await User.findById(accountsManagerId);
    targetUser.failedLoginAttempts = 5;
    targetUser.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000);
    await targetUser.save();

    // Super Admin unlocks the account
    const unlockRes = await request(app)
      .post(`/api/v1/users/${accountsManagerId}/unlock`)
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(unlockRes.status).toBe(200);
    expect(unlockRes.body).toHaveProperty('success', true);

    const refreshedUser = await User.findById(accountsManagerId);
    expect(refreshedUser.failedLoginAttempts).toBe(0);
    expect(refreshedUser.lockoutUntil).toBeNull();
  });
});
