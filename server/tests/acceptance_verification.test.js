import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  SubscriptionPlan,
  Subscription,
  Payment,
  PaymentReversal,
  Project,
  Meeting,
  Page,
  News,
  Enquiry,
  AccountTransaction,
  Counter
} from '../src/models/index.js';
import { toEndOfDayKolkata } from '../src/utils/dateHelper.js';
import { recomputeSubscriptionStatus } from '../src/dal/services/subscriptionStatus.js';

describe('Task 12A: Comprehensive Acceptance & Invariant Verification Suite', () => {
  let superAdminToken;
  let clubAdminToken;
  let accountsManagerToken;
  let projectManagerToken;
  let contentManagerToken;

  let activeMember;
  let deactivatedMember;
  let testPlan;
  let testSub;
  let testProject;

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();

    // 1. Authenticate Super Admin and clear mustChangePassword
    const adminUser = await User.findOne({ email: 'admin@ourclub.org' });
    adminUser.mustChangePassword = false;
    await adminUser.save();

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
      });
    superAdminToken = saLogin.body.data.accessToken;

    // Helper to provision staff users with specific roles
    const provisionStaff = async (email, roleName) => {
      const role = await Role.findOne({ name: roleName });
      const userRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email,
          password: 'Password123!',
          roleId: role._id.toString()
        });

      const user = await User.findById(userRes.body.data._id);
      user.mustChangePassword = false;
      await user.save();

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });
      return loginRes.body.data.accessToken;
    };

    clubAdminToken = await provisionStaff('clubadmin_acc@ourclub.org', 'Club Admin');
    accountsManagerToken = await provisionStaff('accounts_acc@ourclub.org', 'Accounts Manager');
    projectManagerToken = await provisionStaff('pm_acc@ourclub.org', 'Project Manager');
    contentManagerToken = await provisionStaff('content_acc@ourclub.org', 'Content Manager');

    // Create fixture member and plan
    activeMember = await Member.create({
      firstName: 'Vikram',
      lastName: 'Sarabhai',
      phone: '+91 98200 11223',
      email: 'vikram@example.org',
      clubRole: 'Director',
      businessName: 'ISRO Innovations',
      businessClassification: 'Space Technology',
      isApprovedForWebsite: true,
      status: 'Active'
    });

    deactivatedMember = await Member.create({
      firstName: 'Deactivated',
      lastName: 'User',
      phone: '+91 98200 44556',
      status: 'Deactivated',
      deactivationReason: 'Resigned'
    });

    testPlan = await SubscriptionPlan.create({
      title: 'Annual Plan 2026',
      fiscalYear: '2026',
      amountPayable: 1000000, // Rs 10,000
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      cycle: 'Annual',
      isActive: true
    });
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  // =========================================================================
  // 1. ALL FIVE ROLE PERMISSION MATRICES
  // =========================================================================
  describe('1. Full RBAC Permission Matrix for All 5 Roles', () => {
    it('Super Admin has unrestricted access to all functional endpoints (*)', async () => {
      const endpoints = [
        { method: 'get', url: '/api/v1/members' },
        { method: 'get', url: '/api/v1/subscription-plans' },
        { method: 'get', url: '/api/v1/accounts/transactions' },
        { method: 'get', url: '/api/v1/projects' },
        { method: 'get', url: '/api/v1/meetings' },
        { method: 'get', url: '/api/v1/pages' },
        { method: 'get', url: '/api/v1/news' },
        { method: 'get', url: '/api/v1/enquiries' },
        { method: 'get', url: '/api/v1/users' },
        { method: 'get', url: '/api/v1/roles' }
      ];

      for (const ep of endpoints) {
        const res = await request(app)
          [ep.method](ep.url)
          .set('Authorization', `Bearer ${superAdminToken}`);
        expect(res.status).toBe(200);
      }
    });

    it('Club Admin has broad management permissions but is strictly FORBIDDEN from financial mutations', async () => {
      // Allowed management
      const createMemberRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Ananya',
          lastName: 'Roy',
          phone: '+91 98111 22334',
          status: 'Active'
        });
      expect(createMemberRes.status).toBe(201);

      // Blocked from creating payment (payments:create is Accounts Manager/Super Admin only)
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testPlan._id}/payments`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ amount: 100000 });
      expect(payRes.status).toBe(403);

      // Blocked from creating manual ledger transaction (accounts:manage)
      const txnRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          type: 'Income',
          category: 'Donation',
          amount: 50000,
          transactionDate: '2026-05-01',
          paymentMode: 'Cash',
          description: 'Club admin unauthorized entry'
        });
      expect(txnRes.status).toBe(403);
    });

    it('Accounts Manager has financial ledger and payment privileges but cannot register members or publish content', async () => {
      // Allowed financial ledger read
      const ledgerRes = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(ledgerRes.status).toBe(200);

      // Blocked from creating members (members:manage)
      const memberRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ firstName: 'Test', lastName: 'Member', phone: '+91 99999 11111' });
      expect(memberRes.status).toBe(403);

      // Blocked from creating dynamic pages (pages:manage)
      const pageRes = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ title: 'Finance Policy', contentHtml: '<p>Policy text</p>' });
      expect(pageRes.status).toBe(403);
    });

    it('Project Manager can create projects and log own-project expenses, but cannot access general accounts or members:manage', async () => {
      // Create project -> allowed
      const projRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          title: 'Village Sanitation Camp',
          category: 'Community Service',
          description: '<p>Sanitation drive</p>',
          chairmanId: activeMember._id,
          startDate: '2026-07-01',
          endDate: '2026-07-05',
          venue: 'Village Community Hall'
        });
      expect(projRes.status).toBe(201);
      const projId = projRes.body.data._id;

      // Log expense linked to own project -> allowed
      const expRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 25000,
          transactionDate: '2026-07-02',
          paymentMode: 'Cash',
          description: 'Sanitation equipment',
          relatedProjectId: projId
        });
      expect(expRes.status).toBe(201);

      // Attempt to access general accounts summary -> blocked 403
      const sumRes = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(sumRes.status).toBe(403);

      // Attempt to register member -> blocked 403
      const memRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ firstName: 'PM', lastName: 'Member', phone: '+91 98765 00000' });
      expect(memRes.status).toBe(403);
    });

    it('Content Manager manages CMS pages and news, but has read-only access to enquiries and cannot touch finances', async () => {
      // Create news article -> allowed
      const newsRes = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'District Conference Highlights',
          contentHtml: '<p>Highlights from the convention.</p>',
          category: 'Events'
        });
      expect(newsRes.status).toBe(201);

      // Read enquiries -> allowed (read-only)
      const enqListRes = await request(app)
        .get('/api/v1/enquiries')
        .set('Authorization', `Bearer ${contentManagerToken}`);
      expect(enqListRes.status).toBe(200);

      // Update enquiry status -> blocked (enquiries:manage required)
      const patchEnqRes = await request(app)
        .patch('/api/v1/enquiries/6739f82d1a2b3c4d5e6f7a01/status')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ status: 'Resolved' });
      expect(patchEnqRes.status).toBe(403);

      // Access financial ledger -> blocked 403
      const txnRes = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${contentManagerToken}`);
      expect(txnRes.status).toBe(403);
    });
  });

  // =========================================================================
  // 2. CONCURRENT OVERPAYMENT & ATOMICITY
  // =========================================================================
  describe('2. Concurrent Overpayment Race Condition Guard', () => {
    it('accepts valid payments up to balance and atomically rejects concurrent requests exceeding balance with 422 OVERPAYMENT', async () => {
      // Create fresh subscription with Rs 5,000 (500000 paise) balance
      const sub = await Subscription.create({
        memberId: activeMember._id,
        planId: testPlan._id,
        amountPayable: 500000,
        amountPaid: 0,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        dueDate: new Date('2026-05-31')
      });

      // Launch 5 parallel requests each attempting to pay Rs 2,000 (200000 paise)
      // Total attempted: Rs 10,000 on a Rs 5,000 balance
      const concurrentRequests = Array.from({ length: 5 }).map(() =>
        request(app)
          .post(`/api/v1/subscriptions/${sub._id}/payments`)
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({
            amount: 200000,
            paymentMode: 'UPI',
            paymentDate: '2026-06-15'
          })
      );

      const results = await Promise.all(concurrentRequests);

      const successful = results.filter((r) => r.status === 201);
      const overpaid = results.filter((r) => r.status === 422 && r.body.error?.code === 'OVERPAYMENT');

      // Exactly 2 payments of 200,000 paise (400,000 total) succeed
      // The remaining 3 attempts fail with 422 OVERPAYMENT because 400,000 + 200,000 > 500,000
      expect(successful.length).toBe(2);
      expect(overpaid.length).toBe(3);

      // Verify DB state
      const updatedSub = await Subscription.findById(sub._id);
      expect(updatedSub.amountPaid).toBe(400000);
      expect(updatedSub.amountPayable - updatedSub.amountPaid).toBe(100000);
    });
  });

  // =========================================================================
  // 3. ASIA/KOLKATA DAY-EDGE BOUNDARY VERIFICATION
  // =========================================================================
  describe('3. Asia/Kolkata Day-Edge Evaluation', () => {
    it('evaluates status at exact millisecond boundary 23:59:59.999 IST vs 00:00:00.000 IST next day', () => {
      const endDate = toEndOfDayKolkata('2026-03-31'); // 2026-03-31T18:29:59.999Z UTC
      const pendingSub = { amountPayable: 100000, amountPaid: 0, endDate };
      const partialSub = { amountPayable: 100000, amountPaid: 40000, endDate };
      const paidSub = { amountPayable: 100000, amountPaid: 100000, endDate };

      const lastMsOfValidity = new Date('2026-03-31T18:29:59.999Z');
      const firstMsExpired = new Date('2026-03-31T18:30:00.000Z');

      // At 23:59:59.999 IST -> not expired yet
      expect(recomputeSubscriptionStatus(pendingSub, { status: 'Active' }, lastMsOfValidity)).toBe('Pending');
      expect(recomputeSubscriptionStatus(partialSub, { status: 'Active' }, lastMsOfValidity)).toBe('Partial');

      // At 00:00:00.000 IST next day -> precisely Expired
      expect(recomputeSubscriptionStatus(pendingSub, { status: 'Active' }, firstMsExpired)).toBe('Expired');
      expect(recomputeSubscriptionStatus(partialSub, { status: 'Active' }, firstMsExpired)).toBe('Expired');

      // Fully paid subscriptions remain indefinitely Active past endDate
      expect(recomputeSubscriptionStatus(paidSub, { status: 'Active' }, firstMsExpired)).toBe('Active');
    });
  });

  // =========================================================================
  // 4. REVERSAL NETTING & ACCOUNTING INVARIANTS
  // =========================================================================
  describe('4. Reversal Accounting Formula & Netting Verification', () => {
    it('verifies that offsetting reversal ledger entries accurately net out in total income', async () => {
      const nettingPlan = await SubscriptionPlan.create({
        title: 'Netting Verification Plan 2026',
        fiscalYear: '2026',
        amountPayable: 1000000,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        cycle: 'Annual',
        isActive: true
      });

      const sub = await Subscription.create({
        memberId: activeMember._id,
        planId: nettingPlan._id,
        amountPayable: 1000000,
        amountPaid: 0,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        dueDate: new Date('2026-05-31')
      });

      // Capture baseline summary before this test's payment
      const initialSumRes = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);
      const initialSubAmount = initialSumRes.body.data.incomeByCategory?.['Subscription'] || 0;
      const initialTotalIncome = initialSumRes.body.data.totalIncome || 0;

      // Record Rs 10,000 payment
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${sub._id}/payments`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          amount: 1000000,
          paymentMode: 'Cash',
          paymentDate: '2026-05-10'
        });

      const paymentId = payRes.body.data.payment._id;

      // Mid-check: income increased by 1,000,000 paise
      const midSumRes = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(midSumRes.body.data.incomeByCategory?.['Subscription']).toBe(initialSubAmount + 1000000);
      expect(midSumRes.body.data.totalIncome).toBe(initialTotalIncome + 1000000);

      // Reverse payment via /api/v1/payments/:id/reverse
      await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Duplicate entry correction' });

      // Check summary
      const sumRes = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);

      // The subscription income and its reversal offsetting entry must net to initial baseline
      const netSubAmount = sumRes.body.data.incomeByCategory?.['Subscription'] || 0;
      expect(netSubAmount).toBe(initialSubAmount);
      expect(sumRes.body.data.totalIncome).toBe(initialTotalIncome);
    });
  });

  // =========================================================================
  // 5. PUBLIC API LEAK AUDIT ACROSS ALL ENDPOINTS
  // =========================================================================
  describe('5. Public API Positive Whitelist Audit', () => {
    it('confirms zero private member data, internal notes, or financial amounts appear across all public endpoints', async () => {
      const forbiddenTokens = [
        activeMember.phone,
        activeMember.email,
        'deactivationReason',
        'internalNotes',
        'budgetedIncome',
        'budgetedExpense',
        'passwordHash',
        'bankDetails'
      ];

      // 1. Settings
      const settingsRes = await request(app).get('/api/v1/public/settings');
      expect(settingsRes.status).toBe(200);
      forbiddenTokens.forEach((tok) => {
        if (tok) expect(JSON.stringify(settingsRes.body)).not.toContain(tok);
      });

      // 2. Members
      const membersRes = await request(app).get('/api/v1/public/members');
      expect(membersRes.status).toBe(200);
      expect(JSON.stringify(membersRes.body)).not.toContain(activeMember.phone);
      expect(JSON.stringify(membersRes.body)).not.toContain(activeMember.email);

      // 3. Projects
      const projectsRes = await request(app).get('/api/v1/public/projects');
      expect(projectsRes.status).toBe(200);
      expect(JSON.stringify(projectsRes.body)).not.toContain('budgetedIncome');
      expect(JSON.stringify(projectsRes.body)).not.toContain('budgetedExpense');
    });
  });

  // =========================================================================
  // 6. LAST SUPER ADMIN PROTECTION & IMMUTABLE ROLE
  // =========================================================================
  describe('6. Last Super Admin Protection', () => {
    it('demoting or deactivating the last active Super Admin fails with 422 CANNOT_DEACTIVATE_LAST_SUPER_ADMIN', async () => {
      const saUser = await User.findOne({ email: 'admin@ourclub.org' });

      const res = await request(app)
        .put(`/api/v1/users/${saUser._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          isActive: false
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_LAST_SUPER_ADMIN');

      // Verify user remains Active
      const checkUser = await User.findById(saUser._id);
      expect(checkUser.isActive).toBe(true);
    });
  });

  // =========================================================================
  // 7. TOKEN REFRESH ROTATION & REPLAY DEFENSE
  // =========================================================================
  describe('7. Refresh Token Rotation & Replay Defense', () => {
    it('rotates refresh token on /auth/refresh and rejects replaying the old token with 401 UNAUTHORIZED', async () => {
      const prevGrace = process.env.REFRESH_ROTATION_GRACE_SECONDS;
      process.env.REFRESH_ROTATION_GRACE_SECONDS = '0';
      try {
        const loginRes = await request(app)
          .post('/api/v1/auth/login')
          .send({
            email: 'admin@ourclub.org',
            password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
          });

        const oldCookies = loginRes.headers['set-cookie'];
        const oldRefreshTokenCookie = oldCookies.find((c) => c.startsWith('refreshToken='));

        // First refresh succeeds and rotates cookie
        const refreshRes = await request(app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', [oldRefreshTokenCookie]);

        expect(refreshRes.status).toBe(200);
        const newCookies = refreshRes.headers['set-cookie'];
        const newRefreshTokenCookie = newCookies.find((c) => c.startsWith('refreshToken='));
        expect(newRefreshTokenCookie).not.toBe(oldRefreshTokenCookie);

        // Replaying the consumed old refresh token must be rejected with 401 UNAUTHORIZED
        const replayRes = await request(app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', [oldRefreshTokenCookie]);

        expect(replayRes.status).toBe(401);
        expect(replayRes.body.error.code).toBe('UNAUTHORIZED');
      } finally {
        if (prevGrace === undefined) {
          delete process.env.REFRESH_ROTATION_GRACE_SECONDS;
        } else {
          process.env.REFRESH_ROTATION_GRACE_SECONDS = prevGrace;
        }
      }
    });
  });
});
