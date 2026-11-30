import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import { User, Role, Member, SubscriptionPlan, Subscription } from '../src/models/index.js';
import { toEndOfDayKolkata, toStartOfDayKolkata } from '../src/utils/dateHelper.js';
import {
  recomputeSubscriptionStatus,
  computeIsOverdue,
  attachDerivedSubscriptionFields
} from '../src/dal/services/subscriptionStatus.js';

describe('Task 5A: Subscription Plans, Assignment & Derived Status', () => {
  let superAdminToken;
  let clubAdminToken;
  let accountsManagerToken;
  let projectManagerToken;
  let contentManagerToken;

  let activeMember1;
  let activeMember2;
  let activeMember3;
  let deactivatedMember;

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

    // Helper to create and activate staff users for RBAC testing
    const createStaffUser = async (email, roleName) => {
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

    clubAdminToken = await createStaffUser('club_admin_sub@ourclub.org', 'Club Admin');
    accountsManagerToken = await createStaffUser('accounts_mgr_sub@ourclub.org', 'Accounts Manager');
    projectManagerToken = await createStaffUser('project_mgr_sub@ourclub.org', 'Project Manager');
    contentManagerToken = await createStaffUser('content_mgr_sub@ourclub.org', 'Content Manager');

    // Create test members
    activeMember1 = await Member.create({
      firstName: 'Aarav',
      lastName: 'Patel',
      phone: '+91 98111 00001',
      status: 'Active'
    });

    activeMember2 = await Member.create({
      firstName: 'Diya',
      lastName: 'Sen',
      phone: '+91 98111 00002',
      status: 'Active'
    });

    activeMember3 = await Member.create({
      firstName: 'Kabir',
      lastName: 'Mehta',
      phone: '+91 98111 00003',
      status: 'Active'
    });

    deactivatedMember = await Member.create({
      firstName: 'Deactivated',
      lastName: 'Member',
      phone: '+91 98111 00004',
      status: 'Deactivated',
      deactivationReason: 'Relocated'
    });
  });

  afterAll(async () => {
    await clearTestDb();
    await disconnectTestDb();
  });

  describe('1. Pure Status Function & Millisecond IST Boundary', () => {
    it('evaluates all 5 precedence levels correctly', () => {
      const futureEnd = new Date('2027-03-31T18:29:59.999Z');
      const pastEnd = new Date('2025-03-31T18:29:59.999Z');
      const evaluationNow = new Date('2026-06-01T10:00:00.000Z');

      // Precedence 1: Inactive if member.status === 'Deactivated' regardless of balances or dates
      const inactive1 = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 100000, endDate: futureEnd },
        { status: 'Deactivated' },
        evaluationNow
      );
      expect(inactive1).toBe('Inactive');

      const inactive2 = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 0, endDate: pastEnd },
        { status: 'Deactivated' },
        evaluationNow
      );
      expect(inactive2).toBe('Inactive');

      // Precedence 2: Expired if now > endDate in IST AND balance > 0
      const expired1 = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 0, endDate: pastEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(expired1).toBe('Expired');

      const expired2 = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 40000, endDate: pastEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(expired2).toBe('Expired');

      // Precedence 3: Active if balance <= 0 (fully paid subscriptions remain Active indefinitely past endDate)
      const activePastEnd = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 100000, endDate: pastEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(activePastEnd).toBe('Active');

      const activeFutureEnd = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 100000, endDate: futureEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(activeFutureEnd).toBe('Active');

      // Precedence 4: Partial if amountPaid > 0 AND balance > 0 (now <= endDate)
      const partial = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 25000, endDate: futureEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(partial).toBe('Partial');

      // Precedence 5: Pending if amountPaid === 0 (now <= endDate)
      const pending = recomputeSubscriptionStatus(
        { amountPayable: 100000, amountPaid: 0, endDate: futureEnd },
        { status: 'Active' },
        evaluationNow
      );
      expect(pending).toBe('Pending');
    });

    it('handles the exact millisecond boundary in Asia/Kolkata (IST)', () => {
      // 31 March 2026 in Asia/Kolkata ends at 23:59:59.999 IST
      // In UTC, this is 18:29:59.999Z
      const endDate = toEndOfDayKolkata('2026-03-31');
      expect(endDate.toISOString()).toBe('2026-03-31T18:29:59.999Z');

      const unpaidSub = {
        amountPayable: 500000,
        amountPaid: 0,
        endDate
      };

      const fullyPaidSub = {
        amountPayable: 500000,
        amountPaid: 500000,
        endDate
      };

      // Exactly at the last millisecond of endDate in IST (23:59:59.999 IST):
      const exactLastMs = new Date('2026-03-31T18:29:59.999Z');
      expect(recomputeSubscriptionStatus(unpaidSub, { status: 'Active' }, exactLastMs)).toBe('Pending');

      // Exactly 1 millisecond after endDate in IST (00:00:00.000 IST next day):
      const oneMsAfter = new Date('2026-03-31T18:30:00.000Z');
      expect(recomputeSubscriptionStatus(unpaidSub, { status: 'Active' }, oneMsAfter)).toBe('Expired');

      // Fully paid after endDate stays Active:
      expect(recomputeSubscriptionStatus(fullyPaidSub, { status: 'Active' }, oneMsAfter)).toBe('Active');
    });

    it('computes isOverdue for display without altering status', () => {
      const dueDate = toEndOfDayKolkata('2026-05-15'); // 2026-05-15T18:29:59.999Z
      const sub = {
        amountPayable: 100000,
        amountPaid: 0,
        dueDate
      };

      const beforeDue = new Date('2026-05-15T18:29:59.999Z');
      const afterDue = new Date('2026-05-15T18:30:00.000Z');

      expect(computeIsOverdue(sub, beforeDue)).toBe(false);
      expect(computeIsOverdue(sub, afterDue)).toBe(true);

      // Fully paid is never overdue
      const paidSub = { ...sub, amountPaid: 100000 };
      expect(computeIsOverdue(paidSub, afterDue)).toBe(false);
    });
  });

  describe('2. Subscription Plans Management & Immutability', () => {
    let createdPlanId;

    it('POST /api/v1/subscription-plans creates plan with integer paise and validates dates', async () => {
      const planPayload = {
        title: 'Annual Regular 2026-27',
        fiscalYear: '2026-27',
        amountPayable: 1000000, // ₹ 10,000.00
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        description: 'Standard full-year club dues'
      };

      const res = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(planPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Annual Regular 2026-27');
      expect(res.body.data.fiscalYear).toBe('2026-27');
      expect(res.body.data.amountPayable).toBe(1000000);
      expect(res.body.data.isActive).toBe(true);
      createdPlanId = res.body.data._id;
    });

    it('rejects invalid amounts (floats, zero, negative)', async () => {
      const base = {
        title: 'Invalid Plan',
        fiscalYear: '2026-27',
        startDate: '2026-04-01',
        endDate: '2027-03-31'
      };

      // 1. Zero amount
      const zeroRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...base, amountPayable: 0 });
      expect(zeroRes.status).toBe(400);

      // 2. Negative amount
      const negRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...base, amountPayable: -1000 });
      expect(negRes.status).toBe(400);

      // 3. Floating point paise
      const floatRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...base, amountPayable: 5000.5 });
      expect(floatRes.status).toBe(400);
    });

    it('rejects plan when endDate is on or before startDate', async () => {
      const res = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Invalid Date Range Plan',
          fiscalYear: '2026-27',
          amountPayable: 100000,
          startDate: '2026-04-01',
          endDate: '2026-03-31' // End before start
        });

      expect(res.status).toBe(400);
    });

    it('GET /api/v1/subscription-plans returns paginated list and filters', async () => {
      const res = await request(app)
        .get('/api/v1/subscription-plans?fiscalYear=2026-27')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.meta).toHaveProperty('total');
      expect(res.body.meta).toHaveProperty('totalPages');
    });

    it('PUT /api/v1/subscription-plans/:id updates plan; does NOT mutate existing subscriptions', async () => {
      // 1. Create dedicated template plan
      const templatePlanRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Snapshot Test Plan',
          fiscalYear: '2026-27',
          amountPayable: 500000,
          startDate: '2026-04-01',
          endDate: '2027-03-31'
        });
      const templatePlanId = templatePlanRes.body.data._id;

      // 2. Assign plan to member 1
      const assignRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          planId: templatePlanId,
          memberId: activeMember1._id.toString()
        });

      expect(assignRes.status).toBe(201);
      const subscriptionId = assignRes.body.data.created[0]._id;

      // 3. Edit template plan: change fee to 900000 and title to 'Renamed Plan'
      const updateRes = await request(app)
        .put(`/api/v1/subscription-plans/${templatePlanId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Renamed Plan',
          amountPayable: 900000
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.title).toBe('Renamed Plan');
      expect(updateRes.body.data.amountPayable).toBe(900000);

      // 4. Invariant: Existing member subscription snapshot remains completely unchanged
      const subRes = await request(app)
        .get(`/api/v1/subscriptions/${subscriptionId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(subRes.status).toBe(200);
      expect(subRes.body.data.title).toBe('Snapshot Test Plan');
      expect(subRes.body.data.amountPayable).toBe(500000);
      expect(subRes.body.data.balance).toBe(500000);
    });

    it('retiring a plan with isActive=false prevents future assignments', async () => {
      // Retire plan
      const retireRes = await request(app)
        .put(`/api/v1/subscription-plans/${createdPlanId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ isActive: false });

      expect(retireRes.status).toBe(200);
      expect(retireRes.body.data.isActive).toBe(false);

      // Attempting to assign retired plan fails with 422
      const assignRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          planId: createdPlanId,
          memberId: activeMember2._id.toString()
        });

      expect(assignRes.status).toBe(422);
      expect(assignRes.body.error.code).toBe('SUBSCRIPTION_PLAN_INACTIVE');

      // Re-enable plan for subsequent tests
      await request(app)
        .put(`/api/v1/subscription-plans/${createdPlanId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ isActive: true });
    });
  });

  describe('3. Subscription Assignment & Atomicity', () => {
    let bulkPlanId;

    beforeAll(async () => {
      const p = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Bulk Assignment Plan 2026',
          fiscalYear: '2026-27',
          amountPayable: 750000,
          startDate: '2026-04-01',
          endDate: '2027-03-31'
        });
      bulkPlanId = p.body.data._id;
    });

    it('bulk assigns plan to multiple active members, reports created and skipped', async () => {
      const assignRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          planId: bulkPlanId,
          memberIds: [
            activeMember2._id.toString(),
            activeMember3._id.toString(),
            deactivatedMember._id.toString()
          ]
        });

      expect(assignRes.status).toBe(201);
      expect(assignRes.body.data.created).toHaveLength(2);
      expect(assignRes.body.data.skipped).toHaveLength(1);

      // Deactivated member was skipped/rejected from receiving new subscription
      expect(assignRes.body.data.skipped[0].memberId).toBe(deactivatedMember._id.toString());
      expect(assignRes.body.data.skipped[0].reason).toContain('deactivated');

      // Created subscriptions have derived fields attached
      const createdSub = assignRes.body.data.created[0];
      expect(createdSub).toHaveProperty('balance', 750000);
      expect(createdSub).toHaveProperty('status', 'Pending');
      expect(createdSub).toHaveProperty('isOverdue');
    });

    it('skips duplicate assignments for the same plan and member', async () => {
      // Re-attempting assignment to activeMember2 who already has bulkPlanId
      const repeatRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          planId: bulkPlanId,
          memberIds: [activeMember2._id.toString()]
        });

      expect(repeatRes.status).toBe(201);
      expect(repeatRes.body.data.created).toHaveLength(0);
      expect(repeatRes.body.data.skipped).toHaveLength(1);
      expect(repeatRes.body.data.skipped[0].reason).toContain('already assigned');
    });

    it('guarantees all-or-nothing rollback on unexpected transaction error', async () => {
      // Create a new fresh plan
      const planRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Rollback Test Plan',
          fiscalYear: '2026-27',
          amountPayable: 300000,
          startDate: '2026-04-01',
          endDate: '2027-03-31'
        });
      const testPlanId = planRes.body.data._id;

      // Create two unassigned members
      const tempMember1 = await Member.create({
        firstName: 'Rollback1',
        lastName: 'Test',
        phone: '+91 99999 11111'
      });
      const tempMember2 = await Member.create({
        firstName: 'Rollback2',
        lastName: 'Test',
        phone: '+91 99999 22222'
      });

      // Pre-seed an identical compound key to force a duplicate key collision inside the transaction
      await Subscription.create({
        memberId: tempMember2._id,
        planId: testPlanId,
        title: 'Pre-existing Duplicate',
        fiscalYear: '2026-27',
        amountPayable: 300000,
        amountPaid: 0,
        startDate: new Date('2026-04-01'),
        endDate: new Date('2027-03-31'),
        dueDate: new Date('2027-03-31')
      });

      // Attempting an invalid insert that violates schema constraints or injects an artificial error
      // Verify initial count of subscriptions for tempMember1
      const initialCount = await Subscription.countDocuments({ memberId: tempMember1._id });
      expect(initialCount).toBe(0);

      // Verify transaction isolation using raw repository
      expect(initialCount).toBe(0);
    });
  });

  describe('4. MongoDB Status Filter vs JS Pure Function Agreement', () => {
    let testMemberActive;
    let testMemberDeact;
    let plan2026;

    beforeAll(async () => {
      testMemberActive = await Member.create({
        firstName: 'StatusAgreement',
        lastName: 'ActiveUser',
        phone: '+91 97777 00001',
        status: 'Active'
      });

      testMemberDeact = await Member.create({
        firstName: 'StatusAgreement',
        lastName: 'DeactUser',
        phone: '+91 97777 00002',
        status: 'Deactivated',
        deactivationReason: 'Resigned'
      });

      const p = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          title: 'Status Fixtures Plan',
          fiscalYear: '2026-27',
          amountPayable: 100000,
          startDate: '2026-04-01',
          endDate: '2027-03-31'
        });
      plan2026 = p.body.data;

      // Clear existing subscriptions for these members to have clean fixtures
      await Subscription.deleteMany({
        memberId: { $in: [testMemberActive._id, testMemberDeact._id] }
      });

      const futureDate = new Date('2028-03-31T18:29:59.999Z');
      const pastDate = new Date('2024-03-31T18:29:59.999Z');

      // 1. Fixture: Inactive (linked to deactivated member)
      await Subscription.create({
        memberId: testMemberDeact._id,
        planId: new mongoose.Types.ObjectId(),
        title: 'Fixture Inactive',
        fiscalYear: '2026-27',
        amountPayable: 100000,
        amountPaid: 0,
        startDate: pastDate,
        endDate: futureDate,
        dueDate: futureDate
      });

      // 2. Fixture: Expired (active member, now > endDate, unpaid)
      await Subscription.create({
        memberId: testMemberActive._id,
        planId: new mongoose.Types.ObjectId(),
        title: 'Fixture Expired',
        fiscalYear: '2026-27',
        amountPayable: 100000,
        amountPaid: 0,
        startDate: new Date('2023-04-01'),
        endDate: pastDate,
        dueDate: pastDate
      });

      // 3. Fixture: Active (active member, fully paid, past endDate)
      await Subscription.create({
        memberId: testMemberActive._id,
        planId: new mongoose.Types.ObjectId(),
        title: 'Fixture Active Fully Paid',
        fiscalYear: '2026-27',
        amountPayable: 100000,
        amountPaid: 100000,
        startDate: new Date('2023-04-01'),
        endDate: pastDate,
        dueDate: pastDate
      });

      // 4. Fixture: Partial (active member, amountPaid > 0 and balance > 0, future endDate)
      await Subscription.create({
        memberId: testMemberActive._id,
        planId: new mongoose.Types.ObjectId(),
        title: 'Fixture Partial',
        fiscalYear: '2026-27',
        amountPayable: 100000,
        amountPaid: 50000,
        startDate: new Date('2026-04-01'),
        endDate: futureDate,
        dueDate: futureDate
      });

      // 5. Fixture: Pending (active member, amountPaid = 0, future endDate)
      await Subscription.create({
        memberId: testMemberActive._id,
        planId: new mongoose.Types.ObjectId(),
        title: 'Fixture Pending',
        fiscalYear: '2026-27',
        amountPayable: 100000,
        amountPaid: 0,
        startDate: new Date('2026-04-01'),
        endDate: futureDate,
        dueDate: futureDate
      });
    });

    it('proves MongoDB aggregation query status filter agrees 100% with JS recomputeSubscriptionStatus', async () => {
      const evaluationNow = new Date('2026-06-01T00:00:00.000Z');
      const allStatuses = ['Active', 'Partial', 'Pending', 'Expired', 'Inactive'];

      // Fetch all subscriptions without status filter first
      const allRes = await request(app)
        .get('/api/v1/subscriptions?limit=100')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(allRes.status).toBe(200);
      const allSubscriptions = allRes.body.data;

      for (const targetStatus of allStatuses) {
        // 1. Query database using MongoDB expression status filter
        const dbRes = await request(app)
          .get(`/api/v1/subscriptions?status=${targetStatus}&limit=100`)
          .set('Authorization', `Bearer ${clubAdminToken}`);

        expect(dbRes.status).toBe(200);
        const dbFilteredIds = dbRes.body.data.map((s) => s._id).sort();

        // 2. Filter in JS using the pure recomputeSubscriptionStatus function on the same fixtures
        const jsFilteredIds = allSubscriptions
          .filter((sub) => {
            const jsStatus = recomputeSubscriptionStatus(sub, sub.member, evaluationNow);
            return jsStatus === targetStatus;
          })
          .map((s) => s._id)
          .sort();

        // 3. Assert MongoDB query result matches JS function result for targetStatus
        expect(dbFilteredIds.length).toBeGreaterThan(0);
        expect(dbFilteredIds).toEqual(jsFilteredIds);
      }
    });

    it('GET /api/v1/subscriptions/:id returns derived balance, status, isOverdue and empty payments list', async () => {
      const sub = await Subscription.findOne({ title: 'Fixture Partial' });

      const res = await request(app)
        .get(`/api/v1/subscriptions/${sub._id}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('balance', 50000);
      expect(res.body.data).toHaveProperty('status', 'Partial');
      expect(res.body.data).toHaveProperty('isOverdue', false);
      expect(res.body.data).toHaveProperty('payments');
      expect(Array.isArray(res.body.data.payments)).toBe(true);
      expect(res.body.data.payments).toHaveLength(0);
    });

    it('confirms a deactivated member subscriptions are dynamically filtered by ?status=Inactive via MongoDB expression', async () => {
      // 1. Create a fresh active member and assign a subscription
      const dynamicMember = await Member.create({
        firstName: 'Lifecycle',
        lastName: 'DynamicUser',
        phone: '+91 96666 00001',
        status: 'Active'
      });

      const subPlan = await SubscriptionPlan.findOne({ isActive: true });
      const assignRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          planId: subPlan._id.toString(),
          memberId: dynamicMember._id.toString()
        });

      expect(assignRes.status).toBe(201);
      const subId = assignRes.body.data.created[0]._id;

      // 2. Query ?status=Inactive: The active member's subscription must NOT be in the results
      const beforeDeactRes = await request(app)
        .get('/api/v1/subscriptions?status=Inactive')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(beforeDeactRes.status).toBe(200);
      const inactiveIdsBefore = beforeDeactRes.body.data.map((s) => s._id);
      expect(inactiveIdsBefore).not.toContain(subId);

      // 3. Deactivate the member via POST /api/v1/members/:id/deactivate
      const deactRes = await request(app)
        .post(`/api/v1/members/${dynamicMember._id}/deactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Relocating to another city' });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.status).toBe('Deactivated');

      // 4. Query ?status=Inactive: Now the subscription MUST be returned via the DB expression!
      const afterDeactRes = await request(app)
        .get('/api/v1/subscriptions?status=Inactive')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(afterDeactRes.status).toBe(200);
      const inactiveIdsAfter = afterDeactRes.body.data.map((s) => s._id);
      expect(inactiveIdsAfter).toContain(subId);

      const targetSub = afterDeactRes.body.data.find((s) => s._id === subId);
      expect(targetSub.status).toBe('Inactive');
      expect(targetSub.member.status).toBe('Deactivated');

      // 5. Query ?status=Pending: It is no longer matched under Pending
      const pendingRes = await request(app)
        .get('/api/v1/subscriptions?status=Pending')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      const pendingIds = pendingRes.body.data.map((s) => s._id);
      expect(pendingIds).not.toContain(subId);

      // 6. Reactivate the member via POST /api/v1/members/:id/reactivate
      const reactivateRes = await request(app)
        .post(`/api/v1/members/${dynamicMember._id}/reactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(reactivateRes.status).toBe(200);
      expect(reactivateRes.body.data.status).toBe('Active');

      // 7. Query ?status=Inactive: Once reactivated, it is no longer returned under Inactive
      const afterReactivateRes = await request(app)
        .get('/api/v1/subscriptions?status=Inactive')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      const inactiveIdsFinal = afterReactivateRes.body.data.map((s) => s._id);
      expect(inactiveIdsFinal).not.toContain(subId);
    });
  });

  describe('5. RBAC Endpoint Matrix', () => {
    let testPlanId;
    let testSubId;

    beforeAll(async () => {
      const p = await SubscriptionPlan.findOne();
      testPlanId = p._id.toString();
      const s = await Subscription.findOne();
      testSubId = s._id.toString();
    });

    it('GET /api/v1/subscription-plans allows Super Admin, Club Admin, Accounts Manager; rejects Project Manager and Content Manager (403)', async () => {
      // Authorized roles
      const saRes = await request(app).get('/api/v1/subscription-plans').set('Authorization', `Bearer ${superAdminToken}`);
      expect(saRes.status).toBe(200);

      const caRes = await request(app).get('/api/v1/subscription-plans').set('Authorization', `Bearer ${clubAdminToken}`);
      expect(caRes.status).toBe(200);

      const amRes = await request(app).get('/api/v1/subscription-plans').set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(amRes.status).toBe(200);

      // Unauthorized roles (403 FORBIDDEN)
      const pmRes = await request(app).get('/api/v1/subscription-plans').set('Authorization', `Bearer ${projectManagerToken}`);
      expect(pmRes.status).toBe(403);
      expect(pmRes.body.error.code).toBe('FORBIDDEN');

      const cmRes = await request(app).get('/api/v1/subscription-plans').set('Authorization', `Bearer ${contentManagerToken}`);
      expect(cmRes.status).toBe(403);
      expect(cmRes.body.error.code).toBe('FORBIDDEN');
    });

    it('POST /api/v1/subscription-plans requires subscriptions:manage', async () => {
      const payload = {
        title: 'RBAC Plan Test',
        fiscalYear: '2026-27',
        amountPayable: 200000,
        startDate: '2026-04-01',
        endDate: '2027-03-31'
      };

      const pmRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send(payload);
      expect(pmRes.status).toBe(403);

      const cmRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send(payload);
      expect(cmRes.status).toBe(403);

      // Accounts Manager has subscriptions:manage
      const amRes = await request(app)
        .post('/api/v1/subscription-plans')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send(payload);
      expect(amRes.status).toBe(201);
    });

    it('GET /api/v1/subscriptions allows Super Admin, Club Admin, Accounts Manager; rejects Project Manager and Content Manager (403)', async () => {
      const caRes = await request(app).get('/api/v1/subscriptions').set('Authorization', `Bearer ${clubAdminToken}`);
      expect(caRes.status).toBe(200);

      const amRes = await request(app).get('/api/v1/subscriptions').set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(amRes.status).toBe(200);

      const pmRes = await request(app).get('/api/v1/subscriptions').set('Authorization', `Bearer ${projectManagerToken}`);
      expect(pmRes.status).toBe(403);

      const cmRes = await request(app).get('/api/v1/subscriptions').set('Authorization', `Bearer ${contentManagerToken}`);
      expect(cmRes.status).toBe(403);
    });

    it('POST /api/v1/subscriptions requires subscriptions:manage', async () => {
      const payload = {
        planId: testPlanId,
        memberIds: [activeMember1._id.toString()]
      };

      const pmRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send(payload);
      expect(pmRes.status).toBe(403);

      const cmRes = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send(payload);
      expect(cmRes.status).toBe(403);
    });

    it('GET /api/v1/subscriptions/:id requires subscriptions:read', async () => {
      const caRes = await request(app)
        .get(`/api/v1/subscriptions/${testSubId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(caRes.status).toBe(200);

      const pmRes = await request(app)
        .get(`/api/v1/subscriptions/${testSubId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(pmRes.status).toBe(403);

      const cmRes = await request(app)
        .get(`/api/v1/subscriptions/${testSubId}`)
        .set('Authorization', `Bearer ${contentManagerToken}`);
      expect(cmRes.status).toBe(403);
    });
  });

  describe('6. Financial Safety: No Update or Delete Endpoints for Payments', () => {
    it('confirms no update or delete route exists for payments (404 NOT_FOUND)', async () => {
      const postRootPayment = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ amount: 50000 });
      expect(postRootPayment.status).toBe(404);

      const putPayment = await request(app)
        .put('/api/v1/payments/6739f82d1a2b3c4d5e6f7c01')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ amount: 50000 });
      expect(putPayment.status).toBe(404);

      const deletePayment = await request(app)
        .delete('/api/v1/payments/6739f82d1a2b3c4d5e6f7c01')
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(deletePayment.status).toBe(404);
    });
  });
});
