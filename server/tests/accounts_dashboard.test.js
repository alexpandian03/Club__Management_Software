import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  Project,
  Meeting,
  Subscription,
  SubscriptionPlan,
  Payment,
  PaymentReversal,
  AccountTransaction
} from '../src/models/index.js';
import { sanitizeTipTapHtml } from '../src/utils/sanitizer.js';

describe('Task 7: Accounts Ledger, Project Expenses, Summaries, and Dashboard', () => {
  let superAdminToken;
  let clubAdminToken;
  let projectManagerToken;
  let accountsManagerToken;
  let contentManagerToken;

  let superAdminUser;
  let projectManagerUser;
  let accountsManagerUser;

  let activeMember1;
  let activeMember2;
  let deactivatedMember;

  let pmProject;
  let otherProject;
  let testMeeting;

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();

    // 1. Authenticate Super Admin and clear mustChangePassword
    superAdminUser = await User.findOne({ email: 'admin@ourclub.org' });
    superAdminUser.mustChangePassword = false;
    await superAdminUser.save();

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
      });
    superAdminToken = saLogin.body.data.accessToken;

    // 2. Helper to create and authenticate users
    const createAndAuthUser = async (email, roleName) => {
      const role = await Role.findOne({ name: roleName });
      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email,
          password: 'Password123!',
          roleId: role._id.toString()
        });
      const user = await User.findById(res.body.data._id);
      user.mustChangePassword = false;
      await user.save();

      const login = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });
      return { token: login.body.data.accessToken, user };
    };

    const ca = await createAndAuthUser('ca_acc@ourclub.org', 'Club Admin');
    clubAdminToken = ca.token;

    const pm = await createAndAuthUser('pm_acc@ourclub.org', 'Project Manager');
    projectManagerToken = pm.token;
    projectManagerUser = pm.user;

    const am = await createAndAuthUser('am_acc@ourclub.org', 'Accounts Manager');
    accountsManagerToken = am.token;
    accountsManagerUser = am.user;

    const cm = await createAndAuthUser('cm_acc@ourclub.org', 'Content Manager');
    contentManagerToken = cm.token;
  }, 60000);

  afterAll(async () => {
    await clearTestDb();
    await disconnectTestDb();
  });

  beforeEach(async () => {
    // Clear collections for test isolation
    await AccountTransaction.collection.deleteMany({});
    await Payment.collection.deleteMany({});
    await PaymentReversal.collection.deleteMany({});
    await Subscription.collection.deleteMany({});
    await SubscriptionPlan.collection.deleteMany({});
    await Project.collection.deleteMany({});
    await Meeting.collection.deleteMany({});
    await Member.collection.deleteMany({});

    // Seed test members
    activeMember1 = await Member.create({
      firstName: 'Rohan',
      lastName: 'Gavaskar',
      email: 'rohan.g@testclub.org',
      phone: '+91 98450 11111',
      membershipType: 'Regular',
      status: 'Active'
    });

    activeMember2 = await Member.create({
      firstName: 'Sachin',
      lastName: 'Tendulkar',
      email: 'sachin.t@testclub.org',
      phone: '+91 98450 22222',
      membershipType: 'Life',
      status: 'Active'
    });

    deactivatedMember = await Member.create({
      firstName: 'Kapil',
      lastName: 'Dev',
      email: 'kapil.d@testclub.org',
      phone: '+91 98450 33333',
      membershipType: 'Regular',
      status: 'Deactivated',
      deactivationReason: 'Resigned'
    });

    // Seed project owned by Project Manager
    pmProject = await Project.create({
      title: 'Rural Solar Initiative',
      category: 'Community Service',
      description: '<p>Solar electrification for rural school</p>',
      chairmanId: activeMember1._id,
      startDate: new Date('2026-06-01'),
      endDate: new Date('2026-06-15'),
      venue: 'Village High School',
      status: 'Upcoming',
      budgetedIncome: 500000,
      budgetedExpense: 300000,
      createdBy: projectManagerUser._id
    });

    // Seed project owned by someone else
    otherProject = await Project.create({
      title: 'Urban Tree Plantation',
      category: 'Environment',
      description: '<p>Planting 500 saplings</p>',
      chairmanId: activeMember2._id,
      startDate: new Date('2026-07-01'),
      endDate: new Date('2026-07-05'),
      venue: 'Cubbon Park',
      status: 'Upcoming',
      budgetedIncome: 200000,
      budgetedExpense: 150000,
      createdBy: superAdminUser._id
    });

    // Seed test meeting
    testMeeting = await Meeting.create({
      title: 'June AGM Meeting',
      meetingType: 'Regular',
      meetingDate: new Date('2026-06-20'),
      startTime: '18:30',
      endTime: '20:00',
      venue: 'Rotary Center',
      description: '<p>Discussion of annual budget</p>',
      createdBy: superAdminUser._id
    });
  });

  // =========================================================================
  // 1. LEDGER TRANSACTION CREATION & RBAC (POST /accounts/transactions)
  // =========================================================================
  describe('1. Transaction Creation & Input Validation (POST /accounts/transactions)', () => {
    it('Accounts Manager can record valid Income and Expense transactions', async () => {
      const incomeRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Donation',
          amount: 500000, // ₹ 5,000.00
          transactionDate: '2026-06-10',
          paymentMode: 'Bank Transfer',
          description: 'Corporate CSR grant donation',
          payerPayee: 'Apex Industries Ltd'
        });

      expect(incomeRes.status).toBe(201);
      expect(incomeRes.body.success).toBe(true);
      expect(incomeRes.body.data.amount).toBe(500000);
      expect(incomeRes.body.data.type).toBe('Income');
      expect(incomeRes.body.data.category).toBe('Donation');
      expect(incomeRes.body.data.payerPayee).toBe('Apex Industries Ltd');
      expect(incomeRes.body.data.isAutoGenerated).toBe(false);
      expect(incomeRes.body.data.isReversal).toBe(false);

      const expenseRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Event & Administration',
          amount: 150000, // ₹ 1,500.00
          transactionDate: '2026-06-12',
          paymentMode: 'Cash',
          description: 'Meeting refreshments and stationery',
          payerPayee: 'Rotary Cafe',
          relatedMeetingId: testMeeting._id.toString()
        });

      expect(expenseRes.status).toBe(201);
      expect(expenseRes.body.success).toBe(true);
      expect(expenseRes.body.data.amount).toBe(150000);
      expect(expenseRes.body.data.type).toBe('Expense');
      expect(expenseRes.body.data.relatedMeetingId._id.toString()).toBe(testMeeting._id.toString());
    });

    it('Project Manager can record an Expense linked to their own project', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 250000, // ₹ 2,500.00
          transactionDate: '2026-06-05',
          paymentMode: 'Bank Transfer',
          description: 'Solar panels and inverter cables',
          payerPayee: 'SunPower Sol',
          relatedProjectId: pmProject._id.toString()
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.type).toBe('Expense');
      expect(res.body.data.category).toBe('Project');
      expect(res.body.data.amount).toBe(250000);
      expect(res.body.data.relatedProjectId._id.toString()).toBe(pmProject._id.toString());
    });

    it('Project Manager cannot record an Income transaction (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Income',
          category: 'Sponsorship',
          amount: 100000,
          transactionDate: '2026-06-05',
          paymentMode: 'Bank Transfer',
          description: 'Solar initiative banner sponsorship',
          relatedProjectId: pmProject._id.toString()
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Project Manager cannot record an Expense without a relatedProjectId (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Event & Administration',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'General office stationery'
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Project Manager cannot record an Expense for a project they did not create or chair (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 80000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Sapling transport',
          relatedProjectId: otherProject._id.toString()
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Content Manager cannot create transactions (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Travel & Marketing',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Website brochure printing'
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Manual entry cannot use category Subscription (rejected with 400/422)', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Subscription',
          amount: 100000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Manual subscription dues'
        });

      expect([400, 422]).toContain(res.status);
      expect(res.body.error).toBeDefined();
    });

    it('Rejects invalid monetary amounts (floats, negative, zero, non-numeric)', async () => {
      const testCases = [
        { amount: 100.5, desc: 'float amount' },
        { amount: 0, desc: 'zero amount' },
        { amount: -5000, desc: 'negative amount' },
        { amount: 'invalid', desc: 'string amount' }
      ];

      for (const tc of testCases) {
        const res = await request(app)
          .post('/api/v1/accounts/transactions')
          .set('Authorization', `Bearer ${accountsManagerToken}`)
          .send({
            type: 'Income',
            category: 'Donation',
            amount: tc.amount,
            transactionDate: '2026-06-05',
            paymentMode: 'Cash',
            description: tc.desc
          });

        expect([400, 422]).toContain(res.status);
      }
    });

    it('Rejects transactionDate strictly in the future (Asia/Kolkata)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const futureDateStr = futureDate.toISOString().split('T')[0];

      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Donation',
          amount: 100000,
          transactionDate: futureDateStr,
          paymentMode: 'Cash',
          description: 'Future grant'
        });

      expect([400, 422]).toContain(res.status);
    });

    it('Rejects non-Cloudinary receiptDocumentUrl', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Other Expense',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Voucher payment',
          receiptDocumentUrl: 'https://malicious-site.com/receipt.pdf'
        });

      expect([400, 422]).toContain(res.status);
    });

    it('Accepts valid Cloudinary receiptDocumentUrl', async () => {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
      const validUrl = `https://res.cloudinary.com/${cloudName}/raw/upload/v1234/receipt.pdf`;

      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Other Expense',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Voucher payment with receipt',
          receiptDocumentUrl: validUrl
        });

      expect(res.status).toBe(201);
      expect(res.body.data.receiptDocumentUrl).toBe(validUrl);
    });

    it('Rejects receiptDocumentUrl from a different Cloudinary account', async () => {
      const res = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Other Expense',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Voucher payment with alien cloud receipt',
          receiptDocumentUrl: 'https://res.cloudinary.com/foreign_cloud/raw/upload/v1234/receipt.pdf'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Rejects linking to non-existent or deleted entities', async () => {
      const nonExistentId = new mongoose.Types.ObjectId().toString();

      // Project non-existent
      const resProj = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Test',
          relatedProjectId: nonExistentId
        });
      expect(resProj.status).toBe(422);

      // Member deactivated
      const resMember = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Donation',
          amount: 50000,
          transactionDate: '2026-06-05',
          paymentMode: 'Cash',
          description: 'Test donation',
          relatedMemberId: deactivatedMember._id.toString()
        });
      expect(resMember.status).toBe(422);
      expect(resMember.body.error.code).toBe('MEMBER_DEACTIVATED');
    });
  });

  // =========================================================================
  // 2. LEDGER LISTING & RBAC SCOPING (GET /accounts/transactions)
  // =========================================================================
  describe('2. Ledger Listing & Scoping (GET /accounts/transactions)', () => {
    let unlinkedTxn;
    let pmTxn;
    let otherProjTxn;

    beforeEach(async () => {
      // 1. Unlinked transaction
      unlinkedTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Donation',
        amount: 300000,
        transactionDate: new Date('2026-06-01'),
        paymentMode: 'Bank Transfer',
        description: 'General unrestricted donation',
        payerPayee: 'Rotary International',
        createdBy: accountsManagerUser._id
      });

      // 2. Transaction linked to PM Project
      pmTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 200000,
        transactionDate: new Date('2026-06-05'),
        paymentMode: 'Bank Transfer',
        description: 'Solar inverters purchase',
        payerPayee: 'SunPower',
        relatedProjectId: pmProject._id,
        createdBy: projectManagerUser._id
      });

      // 3. Transaction linked to Other Project
      otherProjTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 100000,
        transactionDate: new Date('2026-06-08'),
        paymentMode: 'Cash',
        description: 'Cubbon park fertilizer',
        payerPayee: 'Agro Stores',
        relatedProjectId: otherProject._id,
        createdBy: superAdminUser._id
      });
    });

    it('Super Admin, Club Admin, and Accounts Manager see all transactions', async () => {
      const tokens = [superAdminToken, clubAdminToken, accountsManagerToken];

      for (const token of tokens) {
        const res = await request(app)
          .get('/api/v1/accounts/transactions')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.meta.total).toBe(3);
        const ids = res.body.data.map((t) => t._id.toString());
        expect(ids).toContain(unlinkedTxn._id.toString());
        expect(ids).toContain(pmTxn._id.toString());
        expect(ids).toContain(otherProjTxn._id.toString());
      }
    });

    it('Project Manager sees ONLY entries linked to their own projects', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.meta.total).toBe(1);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]._id.toString()).toBe(pmTxn._id.toString());
      expect(res.body.data[0].relatedProjectId._id.toString()).toBe(pmProject._id.toString());

      // Unlinked and other project transactions must be completely absent
      const ids = res.body.data.map((t) => t._id.toString());
      expect(ids).not.toContain(unlinkedTxn._id.toString());
      expect(ids).not.toContain(otherProjTxn._id.toString());
    });

    it('Content Manager cannot list transactions (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Filters transactions by type, category, and date range', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .query({
          type: 'Expense',
          from: '2026-06-04',
          to: '2026-06-06'
        });

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]._id.toString()).toBe(pmTxn._id.toString());
    });

    it('Text search filters across description and payerPayee', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .query({ search: 'SunPower' });

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].payerPayee).toBe('SunPower');
    });

    it('GET /accounts/transactions/:id respects Project Manager scoping', async () => {
      // PM reading their own project transaction -> Allowed
      const allowedRes = await request(app)
        .get(`/api/v1/accounts/transactions/${pmTxn._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.body.data._id.toString()).toBe(pmTxn._id.toString());

      // PM reading unlinked transaction -> 403 Forbidden
      const unlinkedRes = await request(app)
        .get(`/api/v1/accounts/transactions/${unlinkedTxn._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(unlinkedRes.status).toBe(403);

      // PM reading other project transaction -> 403 Forbidden
      const otherRes = await request(app)
        .get(`/api/v1/accounts/transactions/${otherProjTxn._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(otherRes.status).toBe(403);
    });
  });

  // =========================================================================
  // 3. TRANSACTION EDITING & IMMUTABILITY (PUT /accounts/transactions/:id)
  // =========================================================================
  describe('3. Transaction Editing & Immutability (PUT /accounts/transactions/:id)', () => {
    let manualTxn;
    let autoPaymentTxn;
    let autoReversalTxn;

    beforeEach(async () => {
      manualTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Travel & Marketing',
        amount: 120000,
        transactionDate: new Date('2026-06-01'),
        paymentMode: 'Cash',
        description: 'Brochure printing',
        payerPayee: 'PrintFast',
        isAutoGenerated: false,
        isReversal: false,
        createdBy: accountsManagerUser._id
      });

      autoPaymentTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 1000000,
        transactionDate: new Date('2026-06-01'),
        paymentMode: 'Bank Transfer',
        description: 'Auto subscription payment REC-2026-0001',
        isAutoGenerated: true,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      autoReversalTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 1000000,
        transactionDate: new Date('2026-06-02'),
        paymentMode: 'Bank Transfer',
        description: 'Reversal offset REV-2026-0001',
        isAutoGenerated: true,
        isReversal: true,
        createdBy: superAdminUser._id
      });
    });

    it('Accounts Manager can edit allowed fields on manual transactions', async () => {
      const res = await request(app)
        .put(`/api/v1/accounts/transactions/${manualTxn._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          description: 'Updated Brochure printing with UV lamination',
          payerPayee: 'PrintFast Deluxe',
          paymentMode: 'UPI',
          category: 'Event & Administration'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated Brochure printing with UV lamination');
      expect(res.body.data.payerPayee).toBe('PrintFast Deluxe');
      expect(res.body.data.paymentMode).toBe('UPI');
      expect(res.body.data.category).toBe('Event & Administration');
      expect(res.body.data.updatedBy.email).toBe(accountsManagerUser.email);
    });

    it('Rejects attempts to modify amount or type on manual transactions (422)', async () => {
      // Attempting to change amount
      const amountRes = await request(app)
        .put(`/api/v1/accounts/transactions/${manualTxn._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 150000
        });

      expect([400, 422]).toContain(amountRes.status);

      // Attempting to change type
      const typeRes = await request(app)
        .put(`/api/v1/accounts/transactions/${manualTxn._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income'
        });

      expect([400, 422]).toContain(typeRes.status);
    });

    it('Auto-generated and reversal transactions CANNOT be edited (422 IMMUTABLE_RECORD)', async () => {
      const editPaymentRes = await request(app)
        .put(`/api/v1/accounts/transactions/${autoPaymentTxn._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          description: 'Attempted edit on subscription payment ledger'
        });

      expect(editPaymentRes.status).toBe(422);
      expect(editPaymentRes.body.error.code).toBe('IMMUTABLE_RECORD');

      const editReversalRes = await request(app)
        .put(`/api/v1/accounts/transactions/${autoReversalTxn._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          description: 'Attempted edit on reversal ledger'
        });

      expect(editReversalRes.status).toBe(422);
      expect(editReversalRes.body.error.code).toBe('IMMUTABLE_RECORD');
    });

    it('Manual transactions cannot be deleted', async () => {
      // 1. No DELETE endpoint exists
      const deleteRes = await request(app)
        .delete(`/api/v1/accounts/transactions/${manualTxn._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(deleteRes.status).toBe(404);

      // 2. Mongoose middleware blocks deletion
      await expect(
        AccountTransaction.findByIdAndDelete(manualTxn._id)
      ).rejects.toThrow(/cannot be deleted/i);
    });
  });

  // =========================================================================
  // 4. FINANCIAL SUMMARIES & NET REVERSAL ACCOUNTING (GET /accounts/summary)
  // =========================================================================
  describe('4. Financial Summaries & Net Accounting (GET /accounts/summary)', () => {
    beforeEach(async () => {
      // Scenario per requirement:
      // - Payment of 6000 paise (auto-generated income)
      // - Reversal of 6000 paise (auto-generated income reversal)
      // - Manual Donation of 2000 paise (income)
      // - Manual Event Expense of 1500 paise (expense)
      // Net outcome: Total Income = 2000, Total Expenses = 1500, Net Balance = 500

      // 1. Payment 6000
      await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 6000,
        transactionDate: new Date('2026-05-01'),
        paymentMode: 'Bank Transfer',
        description: 'Subscription payment REC-2026-0001',
        isAutoGenerated: true,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      // 2. Reversal 6000
      await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 6000,
        transactionDate: new Date('2026-05-02'),
        paymentMode: 'Bank Transfer',
        description: 'Subscription reversal REV-2026-0001',
        isAutoGenerated: true,
        isReversal: true,
        createdBy: superAdminUser._id
      });

      // 3. Donation 2000 (linked to pmProject)
      await AccountTransaction.create({
        type: 'Income',
        category: 'Donation',
        amount: 2000,
        transactionDate: new Date('2026-05-10'),
        paymentMode: 'Bank Transfer',
        description: 'Solar donation',
        payerPayee: 'Local Philanthropist',
        relatedProjectId: pmProject._id,
        isAutoGenerated: false,
        isReversal: false,
        createdBy: accountsManagerUser._id
      });

      // 4. Expense 1500 (linked to pmProject)
      await AccountTransaction.create({
        type: 'Expense',
        category: 'Event & Administration',
        amount: 1500,
        transactionDate: new Date('2026-05-12'),
        paymentMode: 'Cash',
        description: 'Volunteer lunch',
        payerPayee: 'Cafe',
        relatedProjectId: pmProject._id,
        isAutoGenerated: false,
        isReversal: false,
        createdBy: projectManagerUser._id
      });
    });

    it('GET /accounts/summary calculates correct net totals and category breakdowns', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .query({
          from: '2026-04-01',
          to: '2027-03-31'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.totalIncome).toBe(2000);
      expect(data.totalExpenses).toBe(1500);
      expect(data.netBalance).toBe(500);

      // Category breakdown: Subscription must net to 0
      expect(data.categoryBreakdown.Subscription.income).toBe(0);
      expect(data.categoryBreakdown.Subscription.expense).toBe(0);
      expect(data.categoryBreakdown.Subscription.net).toBe(0);

      // Donation income
      expect(data.categoryBreakdown.Donation.income).toBe(2000);
      expect(data.incomeByCategory.Donation).toBe(2000);

      // Event & Administration expense
      expect(data.categoryBreakdown['Event & Administration'].expense).toBe(1500);
      expect(data.expensesByCategory['Event & Administration']).toBe(1500);

      // Project-wise financial summary
      expect(data.projectWise).toHaveLength(1);
      const pw = data.projectWise[0];
      expect(pw.projectId).toBe(pmProject._id.toString());
      expect(pw.projectTitle).toBe(pmProject.title);
      expect(pw.income).toBe(2000);
      expect(pw.expense).toBe(1500);
      expect(pw.net).toBe(500);
    });

    it('Project Manager cannot access general accounts summary (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .get('/api/v1/accounts/summary')
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('Project Manager CAN access project summary for their own project', async () => {
      const res = await request(app)
        .get(`/api/v1/accounts/summary/project/${pmProject._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.projectId).toBe(pmProject._id.toString());
      expect(res.body.data.projectTitle).toBe(pmProject.title);
      expect(res.body.data.income).toBe(2000);
      expect(res.body.data.expenses).toBe(1500);
      expect(res.body.data.net).toBe(500);
    });

    it('Project Manager CANNOT access project summary for another project (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .get(`/api/v1/accounts/summary/project/${otherProject._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  // =========================================================================
  // 5. DASHBOARD METRICS & PERMISSION PRUNING (GET /dashboard/summary)
  // =========================================================================
  describe('5. Dashboard Metrics & Permission Pruning (GET /dashboard/summary)', () => {
    let testPlan;

    beforeEach(async () => {
      // 1. Seed subscription plan and subscriptions for dues
      testPlan = await SubscriptionPlan.create({
        title: 'Regular Dues 2026-27',
        fiscalYear: '2026-27',
        amountPayable: 1000000, // ₹ 10,000.00
        startDate: new Date('2026-04-01'),
        endDate: new Date('2027-03-31'),
        isActive: true
      });

      // Active member 1 subscription: fully paid
      await Subscription.create({
        memberId: activeMember1._id,
        planId: testPlan._id,
        title: testPlan.title,
        fiscalYear: testPlan.fiscalYear,
        startDate: testPlan.startDate,
        endDate: testPlan.endDate,
        amountPayable: 1000000,
        amountPaid: 1000000,
        dueDate: testPlan.endDate
      });

      // Active member 2 subscription: partial payment, overdue
      const pastDueDate = new Date();
      pastDueDate.setDate(pastDueDate.getDate() - 10);
      await Subscription.create({
        memberId: activeMember2._id,
        planId: testPlan._id,
        title: testPlan.title,
        fiscalYear: testPlan.fiscalYear,
        startDate: testPlan.startDate,
        endDate: pastDueDate,
        amountPayable: 1000000,
        amountPaid: 400000,
        dueDate: pastDueDate
      });

      // Deactivated member subscription: must be completely excluded from dues metrics
      await Subscription.create({
        memberId: deactivatedMember._id,
        planId: testPlan._id,
        title: testPlan.title,
        fiscalYear: testPlan.fiscalYear,
        startDate: testPlan.startDate,
        endDate: pastDueDate,
        amountPayable: 1000000,
        amountPaid: 0,
        dueDate: pastDueDate
      });

      // 2. Financial ledger entries
      await AccountTransaction.create({
        type: 'Income',
        category: 'Donation',
        amount: 800000,
        transactionDate: new Date(),
        paymentMode: 'Bank Transfer',
        description: 'Annual corpus donation',
        isAutoGenerated: false,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      await AccountTransaction.create({
        type: 'Expense',
        category: 'Travel & Marketing',
        amount: 300000,
        transactionDate: new Date(),
        paymentMode: 'Cash',
        description: 'Club banner print',
        isAutoGenerated: false,
        isReversal: false,
        createdBy: superAdminUser._id
      });
    });

    it('Super Admin, Club Admin, and Accounts Manager receive all four dashboard sections', async () => {
      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.fiscalYear).toMatch(/^\d{4}-\d{2}$/);
      expect(data.members).toBeDefined();
      expect(data.dues).toBeDefined();
      expect(data.finance).toBeDefined();
      expect(data.activity).toBeDefined();
      expect(Array.isArray(data.recentPayments)).toBe(true);
      expect(Array.isArray(data.attentionDues)).toBe(true);

      // Check members metrics
      expect(data.members.total).toBe(3);
      expect(data.members.active).toBe(2);

      // Check dues metrics (excluding deactivated member)
      // Active1: 10k payable, 10k paid, 0 bal
      // Active2: 10k payable, 4k paid, 6k bal, overdue
      // Total payable = 20k, collected = 14k, balance = 6k, overdue = 1
      expect(data.dues.totalPayable).toBe(2000000);
      expect(data.dues.collected).toBe(1400000);
      expect(data.dues.outstandingBalance).toBe(600000);
      expect(data.dues.overdueCount).toBe(1);
      expect(data.dues.outstandingMembersCount).toBe(1);

      // Check attention dues
      expect(data.attentionDues.length).toBe(1);
      expect(data.attentionDues[0].balance).toBe(600000);
      expect(data.attentionDues[0].member).toBeDefined();
      expect(data.attentionDues[0].member.firstName).toBe(activeMember2.firstName);

      // Check finance metrics
      expect(data.finance.totalIncome).toBe(800000);
      expect(data.finance.totalExpenses).toBe(300000);
      expect(data.finance.netBalance).toBe(500000);

      // Check activity metrics
      expect(data.activity.upcomingProjects).toBeDefined();
      expect(data.activity.upcomingMeetings).toBeDefined();
    });

    it('Project Manager dashboard: includes members & activity, OMITS dues and finance', async () => {
      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;

      // Has members:read and projects:read
      expect(data.fiscalYear).toBeDefined();
      expect(data.members).toBeDefined();
      expect(data.activity).toBeDefined();

      // Crucial: Omitted sections must be completely absent keys, NOT null
      expect('dues' in data).toBe(false);
      expect('finance' in data).toBe(false);
      expect('attentionDues' in data).toBe(false);
      expect('recentPayments' in data).toBe(false);
    });

    it('Content Manager dashboard: includes members & activity, OMITS dues and finance', async () => {
      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;

      // Content Manager has members:read, projects:read, meetings:read
      expect(data.fiscalYear).toBeDefined();
      expect(data.members).toBeDefined();
      expect(data.activity).toBeDefined();

      // Content Manager lacks subscriptions:read, accounts:read, payments:read
      expect('dues' in data).toBe(false);
      expect('finance' in data).toBe(false);
      expect('attentionDues' in data).toBe(false);
      expect('recentPayments' in data).toBe(false);
    });
  });

  describe('6. Follow-up: Manual Reversals, Canonical Categories & Cloudinary Security', () => {
    it('Reverses a manual Expense entry and nets correctly in totals and category reports', async () => {
      // 1. Create a manual expense
      const createRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 150000,
          transactionDate: '2026-06-15',
          paymentMode: 'Bank Transfer',
          description: 'Catering bill for workshop',
          payerPayee: 'Apex Catering',
          relatedProjectId: pmProject._id.toString()
        });

      expect(createRes.status).toBe(201);
      const originalTxn = createRes.body.data;

      // 2. Check summary before reversal
      const summaryBefore = await request(app)
        .get('/api/v1/accounts/summary?from=2026-06-01&to=2026-12-31')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(summaryBefore.status).toBe(200);
      expect(summaryBefore.body.data.totalExpenses).toBe(150000);
      expect(summaryBefore.body.data.expensesByCategory.Project).toBe(150000);
      expect(summaryBefore.body.data.netBalance).toBe(-150000); // Negative net balance!

      // 3. Reverse the manual entry
      const revRes = await request(app)
        .post(`/api/v1/accounts/transactions/${originalTxn._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          reason: 'Catering was cancelled due to heavy rain'
        });

      expect(revRes.status).toBe(201);
      expect(revRes.body.success).toBe(true);
      const reversalTxn = revRes.body.data;

      expect(reversalTxn.type).toBe('Expense');
      expect(reversalTxn.category).toBe('Project');
      expect(reversalTxn.amount).toBe(150000);
      expect(reversalTxn.isReversal).toBe(true);
      expect(reversalTxn.isAutoGenerated).toBe(false);
      expect(reversalTxn.relatedTransactionId).toBe(originalTxn._id);
      expect(reversalTxn.relatedProjectId).toBe(pmProject._id.toString());
      expect(reversalTxn.payerPayee).toBe('Apex Catering');

      // 4. Check summary after reversal (totals and categories net to 0)
      const summaryAfter = await request(app)
        .get('/api/v1/accounts/summary?from=2026-06-01&to=2026-12-31')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(summaryAfter.status).toBe(200);
      expect(summaryAfter.body.data.totalExpenses).toBe(0);
      expect(summaryAfter.body.data.expensesByCategory.Project || 0).toBe(0);
      expect(summaryAfter.body.data.netBalance).toBe(0);

      // Check project summary nets to 0
      const projectSummary = await request(app)
        .get(`/api/v1/accounts/summary/project/${pmProject._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(projectSummary.status).toBe(200);
      expect(projectSummary.body.data.expenses).toBe(0);
      expect(projectSummary.body.data.net).toBe(0);
    });

    it('Rejects double reversal of the same manual transaction', async () => {
      const createRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Donation',
          amount: 80000,
          transactionDate: '2026-07-01',
          paymentMode: 'Cash',
          description: 'Cash donation from local patron'
        });

      const txnId = createRes.body.data._id;

      // First reversal succeeds
      const rev1 = await request(app)
        .post(`/api/v1/accounts/transactions/${txnId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Donor requested refund of mistaken amount' });
      expect(rev1.status).toBe(201);

      // Second reversal fails with 422 ALREADY_REVERSED
      const rev2 = await request(app)
        .post(`/api/v1/accounts/transactions/${txnId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Attempting duplicate reversal' });
      expect(rev2.status).toBe(422);
      expect(rev2.body.error.code).toBe('ALREADY_REVERSED');
    });

    it('Rejects reversing auto-generated payment entries or existing reversals', async () => {
      // 1. Create an auto-generated entry
      const autoTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 50000,
        transactionDate: new Date(),
        description: 'Auto-generated payment entry',
        paymentMode: 'Cash',
        isAutoGenerated: true,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      const revAuto = await request(app)
        .post(`/api/v1/accounts/transactions/${autoTxn._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Trying to reverse auto-generated entry' });
      expect(revAuto.status).toBe(422);
      expect(revAuto.body.error.code).toBe('CANNOT_REVERSE_AUTOGENERATED');

      // 2. Create a manual transaction and reverse it
      const manualTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Meeting',
        amount: 40000,
        transactionDate: new Date(),
        description: 'Board meeting refreshments',
        paymentMode: 'Cash',
        isAutoGenerated: false,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      const revRes = await request(app)
        .post(`/api/v1/accounts/transactions/${manualTxn._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Refreshment vendor invoiced wrong amount' });
      expect(revRes.status).toBe(201);
      const reversalId = revRes.body.data._id;

      // 3. Attempting to reverse the reversal itself fails
      const revRev = await request(app)
        .post(`/api/v1/accounts/transactions/${reversalId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Attempting to reverse a reversal' });
      expect(revRev.status).toBe(422);
      expect(revRev.body.error.code).toBe('CANNOT_REVERSE_REVERSAL');
    });

    it('Validates reversal reason minimum length (min 5 characters)', async () => {
      const manualTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Sponsorship',
        amount: 100000,
        transactionDate: new Date(),
        description: 'Annual gala bronze sponsor',
        paymentMode: 'Bank Transfer',
        isAutoGenerated: false,
        isReversal: false,
        createdBy: superAdminUser._id
      });

      const res = await request(app)
        .post(`/api/v1/accounts/transactions/${manualTxn._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Bad' }); // Only 3 characters!

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Project Manager cannot edit or reverse transactions (403 FORBIDDEN)', async () => {
      // Create a project expense
      const expRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 75000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Banner printing for project',
          relatedProjectId: pmProject._id.toString()
        });

      expect(expRes.status).toBe(201);
      const txnId = expRes.body.data._id;

      // Project Manager attempts PUT (edit) -> 403
      const putRes = await request(app)
        .put(`/api/v1/accounts/transactions/${txnId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ description: 'Attempting to edit narration' });
      expect(putRes.status).toBe(403);

      // Project Manager attempts POST reverse -> 403
      const revRes = await request(app)
        .post(`/api/v1/accounts/transactions/${txnId}/reverse`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ reason: 'Project Manager attempting reversal' });
      expect(revRes.status).toBe(403);
    });

    it('Project Manager sees ONLY transactions linked to their own projects', async () => {
      // 1. Transaction on PM's project
      await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'PM project expense',
          relatedProjectId: pmProject._id.toString()
        });

      // 2. Transaction on another project (created by Accounts Manager)
      const otherRes = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 60000,
          transactionDate: '2026-06-21',
          paymentMode: 'Cash',
          description: 'Other project expense',
          relatedProjectId: otherProject._id.toString()
        });
      const otherTxnId = otherRes.body.data._id;

      // 3. Unlinked transaction (created by Accounts Manager)
      await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Travel & Marketing',
          amount: 30000,
          transactionDate: '2026-06-22',
          paymentMode: 'Cash',
          description: 'Unlinked travel expense'
        });

      // 4. PM lists transactions: should only receive the 1 transaction linked to pmProject
      const listRes = await request(app)
        .get('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBe(1);
      expect(listRes.body.data[0].relatedProjectId._id).toBe(pmProject._id.toString());

      // 5. PM attempts to get other project transaction directly -> 403
      const getOtherRes = await request(app)
        .get(`/api/v1/accounts/transactions/${otherTxnId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(getOtherRes.status).toBe(403);
    });

    it('Category validation: validates category against transaction type and reserves Subscription', async () => {
      // 1. Manual creation with Subscription is rejected for Income
      const subIncome = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Subscription',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Manual subscription attempt'
        });
      expect(subIncome.status).toBe(400);
      expect(subIncome.body.error.code).toBe('VALIDATION_ERROR');

      // 2. Expense category on Income type is rejected (e.g. Meeting on Income)
      const meetingIncome = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Meeting',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Meeting income attempt'
        });
      expect(meetingIncome.status).toBe(400);
      expect(meetingIncome.body.error.code).toBe('VALIDATION_ERROR');

      // 3. Income category on Expense type is rejected (e.g. Donation on Expense)
      const donationExpense = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Donation',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Donation expense attempt'
        });
      expect(donationExpense.status).toBe(400);
      expect(donationExpense.body.error.code).toBe('VALIDATION_ERROR');

      // 4. "Project" is valid for BOTH Income and Expense
      const projectIncome = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Income',
          category: 'Project',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Project income ticket sale'
        });
      expect(projectIncome.status).toBe(201);

      const projectExpense = await request(app)
        .post('/api/v1/accounts/transactions')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          type: 'Expense',
          category: 'Project',
          amount: 50000,
          transactionDate: '2026-06-20',
          paymentMode: 'Cash',
          description: 'Project logistical expense'
        });
      expect(projectExpense.status).toBe(201);

      // 5. Updating an Expense transaction to an Income category is rejected
      const updateMismatch = await request(app)
        .put(`/api/v1/accounts/transactions/${projectExpense.body.data._id}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ category: 'Sponsorship' });
      expect(updateMismatch.status).toBe(422);
      expect(updateMismatch.body.error.code).toBe('INVALID_TRANSACTION_CATEGORY');
    });

    it('Cloudinary URL security: rejects foreign cloud names across all entities and sanitizer', async () => {
      const foreignPhoto = 'https://res.cloudinary.com/hacker_cloud/image/upload/v1/photo.jpg';
      const foreignDoc = 'https://res.cloudinary.com/hacker_cloud/raw/upload/v1/doc.pdf';

      // 1. Project photos/documents with wrong cloud name
      const projRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          title: 'Foreign Cloud Project',
          description: '<p>Project description</p>',
          chairmanId: activeMember1._id.toString(),
          startDate: '2026-08-01',
          endDate: '2026-08-02',
          photos: [foreignPhoto]
        });
      expect(projRes.status).toBe(400);
      expect(projRes.body.error.code).toBe('VALIDATION_ERROR');

      // 2. Member profile photo with wrong cloud name
      const memberRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Foreign',
          lastName: 'Tester',
          phone: '+919999900099',
          profilePhotoUrl: foreignPhoto
        });
      expect(memberRes.status).toBe(400);
      expect(memberRes.body.error.code).toBe('VALIDATION_ERROR');

      // 3. Meeting documents with wrong cloud name
      const meetingRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          title: 'Foreign Cloud Meeting',
          meetingDate: '2026-08-10',
          documents: [foreignDoc]
        });
      expect(meetingRes.status).toBe(400);
      expect(meetingRes.body.error.code).toBe('VALIDATION_ERROR');

      // 4. Sanitizer strips foreign cloud images while preserving valid cloud images
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
      const validImg = `https://res.cloudinary.com/${cloudName}/image/upload/v1/legit.jpg`;
      const htmlInput = `<p>Test <img src="${validImg}" alt="Good"> and <img src="${foreignPhoto}" alt="Bad"></p>`;
      const sanitized = sanitizeTipTapHtml(htmlInput);
      expect(sanitized).toContain(validImg);
      expect(sanitized).not.toContain('hacker_cloud');
    });

    it('POST /api/v1/accounts/reconcile enforces accounts:manage permission and returns report-only integrity status', async () => {
      // 1. Unauthenticated rejects with 401
      const unauthRes = await request(app).post('/api/v1/accounts/reconcile');
      expect(unauthRes.status).toBe(401);

      // 2. Project Manager (lacks accounts:manage) rejects with 403
      const forbiddenRes = await request(app)
        .post('/api/v1/accounts/reconcile')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

      // 3. Accounts Manager (has accounts:manage) succeeds with 200 and integrity summary
      const successRes = await request(app)
        .post('/api/v1/accounts/reconcile')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(successRes.status).toBe(200);
      expect(successRes.body.success).toBe(true);
      expect(successRes.body.data).toHaveProperty('subscriptionsChecked');
      expect(successRes.body.data).toHaveProperty('discrepanciesFound');
      expect(successRes.body.data).toHaveProperty('status');
      expect(typeof successRes.body.data.subscriptionsChecked).toBe('number');
      expect(typeof successRes.body.data.discrepanciesFound).toBe('number');
      expect(['HEALTHY', 'DISCREPANCIES_DETECTED']).toContain(successRes.body.data.status);
    });
  });
});
