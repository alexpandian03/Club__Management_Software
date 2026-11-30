import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb, getTestUri } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  SubscriptionPlan,
  Subscription,
  Payment,
  PaymentReversal,
  AccountTransaction,
  Counter
} from '../src/models/index.js';
import {
  reconcileSubscription,
  reconcileAllSubscriptions
} from '../src/dal/services/reconciliationService.js';
import { getAggregatedTotals } from '../src/dal/repositories/accountRepository.js';
import * as accountRepo from '../src/dal/repositories/accountRepository.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Task 5B: Payments, Receipts and Reversals', () => {
  let superAdminToken;
  let clubAdminToken;
  let accountsManagerToken;
  let projectManagerToken;
  let contentManagerToken;

  let testMember;
  let deactivatedMember;
  let testPlan;
  let testSubscription;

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
        .send({
          email,
          password: 'Password123!'
        });
      return loginRes.body.data.accessToken;
    };

    clubAdminToken = await createStaffUser('clubadmin@ourclub.org', 'Club Admin');
    accountsManagerToken = await createStaffUser('treasurer@ourclub.org', 'Accounts Manager');
    projectManagerToken = await createStaffUser('pm@ourclub.org', 'Project Manager');
    contentManagerToken = await createStaffUser('content@ourclub.org', 'Content Manager');
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    // Clear operational collections via native collection driver between test cases
    await Payment.collection.deleteMany({});
    await PaymentReversal.collection.deleteMany({});
    await AccountTransaction.collection.deleteMany({});
    await Subscription.collection.deleteMany({});
    await SubscriptionPlan.collection.deleteMany({});
    await Member.collection.deleteMany({});
    await Counter.collection.deleteMany({});

    // Create active member
    testMember = await Member.create({
      firstName: 'Rajesh',
      lastName: 'Kumar',
      email: 'rajesh.kumar@example.org',
      phone: '+91 98450 11111',
      membershipType: 'Regular',
      status: 'Active'
    });

    // Create deactivated member
    deactivatedMember = await Member.create({
      firstName: 'Sunil',
      lastName: 'Gavaskar',
      email: 'sunil.g@example.org',
      phone: '+91 98450 22222',
      membershipType: 'Regular',
      status: 'Deactivated',
      deactivationReason: 'Relocated overseas'
    });

    // Create 10,000 INR (1,000,000 paise) plan
    testPlan = await SubscriptionPlan.create({
      title: 'Annual Regular 2026-27',
      fiscalYear: '2026-27',
      amountPayable: 1000000, // Rs 10,000 in paise
      startDate: new Date('2026-04-01T00:00:00.000Z'),
      endDate: new Date('2027-03-31T23:59:59.999Z'),
      isActive: true
    });

    // Assign to active member
    testSubscription = await Subscription.create({
      memberId: testMember._id,
      planId: testPlan._id,
      title: testPlan.title,
      fiscalYear: testPlan.fiscalYear,
      amountPayable: testPlan.amountPayable,
      amountPaid: 0,
      startDate: testPlan.startDate,
      endDate: testPlan.endDate,
      dueDate: testPlan.endDate
    });
  });

  describe('1. Record Payment & Atomic Overpayment Guard', () => {
    it('records partial payment (Rs 6,000 on Rs 10,000 plan): 201, receipt REC-..., balance 400000 paise, status Partial', async () => {
      const res = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 600000, // Rs 6,000 in paise
          paymentMode: 'Bank Transfer',
          referenceNumber: 'NEFT-889900',
          notes: 'First installment'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.receiptNumber).toMatch(/^REC-\d{4}(-\d{2})?-\d{5}$/);
      expect(res.body.data.amount).toBe(600000);
      expect(res.body.data.balance).toBe(400000);
      expect(res.body.data.subscriptionStatus).toBe('Partial');

      // Verify DB state
      const payments = await Payment.find({ subscriptionId: testSubscription._id });
      expect(payments).toHaveLength(1);
      expect(payments[0].receiptNumber).toBe(res.body.data.receiptNumber);
      expect(payments[0].amount).toBe(600000);
      expect(payments[0].paymentMode).toBe('Bank Transfer');
      expect(payments[0].referenceNumber).toBe('NEFT-889900');
      expect(payments[0].notes).toBe('First installment');

      // Verify Ledger Entry
      const transactions = await AccountTransaction.find({ relatedPaymentId: payments[0]._id });
      expect(transactions).toHaveLength(1);
      expect(transactions[0].type).toBe('Income');
      expect(transactions[0].category).toBe('Subscription');
      expect(transactions[0].amount).toBe(600000);
      expect(transactions[0].isReversal).toBe(false);
      expect(transactions[0].isAutoGenerated).toBe(true);

      // Verify Subscription amountPaid updated
      const updatedSub = await Subscription.findById(testSubscription._id);
      expect(updatedSub.amountPaid).toBe(600000);
    });

    it('pays remaining Rs 4,000 (status Active); subsequent payment rejected with 422 OVERPAYMENT', async () => {
      // 1. Pay Rs 6,000
      await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 600000, paymentMode: 'Cash' })
        .expect(201);

      // 2. Pay remaining Rs 4,000
      const pay2 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 400000, paymentMode: 'UPI', referenceNumber: 'UPI-7711' });

      expect(pay2.status).toBe(201);
      expect(pay2.body.data.balance).toBe(0);
      expect(pay2.body.data.subscriptionStatus).toBe('Active');

      // 3. Pay again on zero balance -> 422 OVERPAYMENT
      const pay3 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 10000, paymentMode: 'Cash' });

      expect(pay3.status).toBe(422);
      expect(pay3.body.error.code).toBe('OVERPAYMENT');

      // Verify nothing written on overpayment
      const payments = await Payment.find({ subscriptionId: testSubscription._id });
      expect(payments).toHaveLength(2);
      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(1000000);
    });

    it('rejects OVERPAYMENT in one request (Rs 11,000 on Rs 10,000 plan): zero payments, zero ledger entries, counter unchanged', async () => {
      const res = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 1100000, // Rs 11,000 on 10,000 plan
          paymentMode: 'Bank Transfer'
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('OVERPAYMENT');

      const paymentsCount = await Payment.countDocuments();
      expect(paymentsCount).toBe(0);

      const txCount = await AccountTransaction.countDocuments();
      expect(txCount).toBe(0);

      const counterCount = await Counter.countDocuments();
      expect(counterCount).toBe(0);

      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(0);
    });

    it('an overpayment attempt leaves the receipt counter unchanged', async () => {
      // 1. Initial valid payment of Rs 2,000 (consumes sequence 1)
      const pay1 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 200000, paymentMode: 'Cash' });
      expect(pay1.status).toBe(201);
      expect(pay1.body.data.receiptNumber).toMatch(/-00001$/);

      const counterBefore = await Counter.findOne({ _id: /^receipt_/ });
      expect(counterBefore).toBeDefined();
      const initialSeq = counterBefore.seq;
      expect(initialSeq).toBe(1);

      // 2. Overpayment attempt: Rs 90,000 on remaining Rs 8,000 balance -> 422 OVERPAYMENT
      const overpayRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 9000000, paymentMode: 'Cash' });
      expect(overpayRes.status).toBe(422);
      expect(overpayRes.body.error.code).toBe('OVERPAYMENT');

      // 3. Counter sequence in MongoDB must remain strictly unchanged
      const counterAfter = await Counter.findOne({ _id: /^receipt_/ });
      expect(counterAfter.seq).toBe(initialSeq);

      // 4. Next valid payment of Rs 1,000 consumes sequence 2 without gap
      const pay2 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 100000, paymentMode: 'Cash' });
      expect(pay2.status).toBe(201);
      expect(pay2.body.data.receiptNumber).toMatch(/-00002$/);

      const counterFinal = await Counter.findOne({ _id: /^receipt_/ });
      expect(counterFinal.seq).toBe(2);
    });

    it('confirms POST /api/v1/payments is removed and returns 404 (only /subscriptions/:id/payments is accepted)', async () => {
      const res = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          subscriptionId: testSubscription._id,
          amount: 100000,
          paymentMode: 'Cash'
        });
      expect(res.status).toBe(404);
    });

    it('rejects payment for a deactivated member with 422 MEMBER_DEACTIVATED', async () => {
      const deactSub = await Subscription.create({
        memberId: deactivatedMember._id,
        planId: testPlan._id,
        title: testPlan.title,
        fiscalYear: testPlan.fiscalYear,
        amountPayable: testPlan.amountPayable,
        amountPaid: 0,
        startDate: testPlan.startDate,
        endDate: testPlan.endDate,
        dueDate: testPlan.endDate
      });

      const res = await request(app)
        .post(`/api/v1/subscriptions/${deactSub._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 500000,
          paymentMode: 'Cash'
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('MEMBER_DEACTIVATED');
    });

    it('rejects future-dated payments in Asia/Kolkata with 400', async () => {
      // Create tomorrow's date string YYYY-MM-DD
      const tomorrow = new Date(Date.now() + 86400000 * 2);
      const futureDateStr = tomorrow.toISOString().split('T')[0];

      const res = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 500000,
          paymentMode: 'Cash',
          paymentDate: futureDateStr
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('future');
    });

    it('rejects float, zero, negative, and string amounts with 400', async () => {
      // Float
      const r1 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 100.5, paymentMode: 'Cash' });
      expect(r1.status).toBe(400);

      // Zero
      const r2 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 0, paymentMode: 'Cash' });
      expect(r2.status).toBe(400);

      // Negative
      const r3 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: -500, paymentMode: 'Cash' });
      expect(r3.status).toBe(400);

      // String amount
      const r4 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: '5000', paymentMode: 'Cash' });
      expect(r4.status).toBe(400);
    });
  });

  describe('2. Concurrency & Atomicity', () => {
    it('handles two simultaneous payments of Rs 6,000 on Rs 10,000 subscription: exactly one succeeds, the other gets OVERPAYMENT', async () => {
      const p1 = request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 600000, paymentMode: 'Bank Transfer' });

      const p2 = request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 600000, paymentMode: 'Bank Transfer' });

      const [res1, res2] = await Promise.all([p1, p2]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([201, 422]);

      const failedRes = res1.status === 422 ? res1 : res2;
      expect(failedRes.body.error.code).toBe('OVERPAYMENT');

      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(600000);

      const paymentsCount = await Payment.countDocuments({ subscriptionId: testSubscription._id });
      expect(paymentsCount).toBe(1);
    });

    it('10 concurrent small payments result in unique, gap-free receipt numbers', async () => {
      const requests = Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
          .set('Authorization', `Bearer ${accountsManagerToken}`)
          .send({ amount: 10000, paymentMode: 'UPI', notes: `Small payment ${i + 1}` })
      );

      const responses = await Promise.all(requests);
      for (const res of responses) {
        expect(res.status).toBe(201);
      }

      const receiptNumbers = responses.map((r) => r.body.data.receiptNumber);
      const uniqueReceipts = new Set(receiptNumbers);
      expect(uniqueReceipts.size).toBe(10);

      // Verify sequence is gap-free (e.g. 00001 through 00010)
      const seqs = receiptNumbers
        .map((r) => parseInt(r.split('-').pop(), 10))
        .sort((a, b) => a - b);
      expect(seqs).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(100000); // 10 * 10,000 paise
    });

    it('atomicity: injects error during transaction; asserts 100% rollback (zero payments, zero ledger entries, zero amountPaid change)', async () => {
      // Spy on createAccountTransactions to simulate unexpected ledger failure inside transaction
      const spy = vi.spyOn(accountRepo, 'createAccountTransactions').mockImplementationOnce(async () => {
        const err = new Error('SIMULATED_LEDGER_FAILURE');
        err.statusCode = 500;
        throw err;
      });

      const res = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 500000,
          paymentMode: 'Cash'
        });

      expect(res.status).toBe(500);

      // Verify complete rollback
      const payments = await Payment.find({ subscriptionId: testSubscription._id });
      expect(payments).toHaveLength(0);

      const transactions = await AccountTransaction.find();
      expect(transactions).toHaveLength(0);

      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(0);

      spy.mockRestore();
    });
  });

  describe('3. Printable Receipt & List Endpoints', () => {
    it('returns structured printable receipt JSON without club bank account details', async () => {
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 600000,
          paymentMode: 'Bank Transfer',
          referenceNumber: 'NEFT-554433',
          notes: 'Half payment'
        });

      const paymentId = payRes.body.data.payment._id;

      const receiptRes = await request(app)
        .get(`/api/v1/payments/${paymentId}/receipt`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);

      expect(receiptRes.status).toBe(200);
      const data = receiptRes.body.data;
      expect(data.receiptNumber).toBe(payRes.body.data.receiptNumber);
      expect(data.amount).toBe(600000);
      expect(data.balance).toBe(400000);
      expect(data.paymentMode).toBe('Bank Transfer');
      expect(data.referenceNumber).toBe('NEFT-554433');
      expect(data.member.name).toBe('Rajesh Kumar');
      expect(data.member.phone).toBe('+91 98450 11111');
      expect(data.planTitle).toBe('Annual Regular 2026-27');
      expect(data.club.name).toBeTruthy();
      expect(data.club.bankDetails).toBeUndefined(); // Never leak bank details
      expect(data.reversed).toBe(false);
    });

    it('lists subscription payments and all payments with derived reversed flag', async () => {
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 400000,
          paymentMode: 'Cash'
        });
      const paymentId = payRes.body.data.payment._id;

      // 1. Subscription-scoped payments list
      const subListRes = await request(app)
        .get(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);

      expect(subListRes.status).toBe(200);
      expect(subListRes.body.data).toHaveLength(1);
      expect(subListRes.body.data[0]._id).toBe(paymentId);
      expect(subListRes.body.data[0].reversed).toBe(false);

      // 2. Global payments list
      const allListRes = await request(app)
        .get('/api/v1/payments')
        .set('Authorization', `Bearer ${accountsManagerToken}`);

      expect(allListRes.status).toBe(200);
      expect(allListRes.body.data).toHaveLength(1);
      expect(allListRes.body.data[0].reversed).toBe(false);
      expect(allListRes.body.meta.total).toBe(1);
    });
  });

  describe('4. Reversals & Net Accounting Aggregation', () => {
    it('executes full payment reversal: restores amountPaid, creates REV voucher and offset ledger entry', async () => {
      // 1. Pay Rs 6,000
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          amount: 600000,
          paymentMode: 'Cheque',
          referenceNumber: 'CHQ-123456'
        });
      const paymentId = payRes.body.data.payment._id;

      // 2. Reverse payment
      const revRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          reason: 'Cheque bounced due to signature mismatch.'
        });

      expect(revRes.status).toBe(200);
      expect(revRes.body.success).toBe(true);
      expect(revRes.body.data.reversalVoucherNumber).toMatch(/^REV-\d{4}(-\d{2})?-\d{5}$/);
      expect(revRes.body.data.amount).toBe(600000);
      expect(revRes.body.data.newSubscriptionStatus).toBe('Pending');

      // 3. Subscription amountPaid restored to 0
      const sub = await Subscription.findById(testSubscription._id);
      expect(sub.amountPaid).toBe(0);

      // 4. Original Payment document remains untouched
      const originalPayment = await Payment.findById(paymentId);
      expect(originalPayment.amount).toBe(600000);
      expect(originalPayment.receiptNumber).toBe(payRes.body.data.receiptNumber);

      // 5. Reversal voucher record created
      const reversalDoc = await PaymentReversal.findOne({ originalPaymentId: paymentId });
      expect(reversalDoc).toBeTruthy();
      expect(reversalDoc.reason).toBe('Cheque bounced due to signature mismatch.');
      expect(reversalDoc.amount).toBe(600000);

      // 6. Reversing AccountTransaction created (positive amount, isReversal: true, Income/Subscription)
      const reversingTx = await AccountTransaction.findOne({
        relatedPaymentId: paymentId,
        isReversal: true
      });
      expect(reversingTx).toBeTruthy();
      expect(reversingTx.type).toBe('Income');
      expect(reversingTx.category).toBe('Subscription');
      expect(reversingTx.amount).toBe(600000); // Positive integer paise
      expect(reversingTx.isReversal).toBe(true);
      expect(reversingTx.isAutoGenerated).toBe(true);
      expect(reversingTx.description).toContain(originalPayment.receiptNumber);

      // 7. Second reversal attempt returns 422 PAYMENT_ALREADY_REVERSED
      const secondRev = await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({
          reason: 'Attempting duplicate reversal'
        });
      expect(secondRev.status).toBe(422);
      expect(secondRev.body.error.code).toBe('PAYMENT_ALREADY_REVERSED');

      // 8. Printable receipt now reports reversed: true
      const receiptRes = await request(app)
        .get(`/api/v1/payments/${paymentId}/receipt`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(receiptRes.body.data.reversed).toBe(true);
      expect(receiptRes.body.data.reversalVoucherNumber).toBe(revRes.body.data.reversalVoucherNumber);
      expect(receiptRes.body.data.reversalReason).toBe('Cheque bounced due to signature mismatch.');
    });

    it('net income calculation: sum(Income, not reversal) - sum(Income, reversal) equals zero after payment and reversal', async () => {
      // 1. Pay Rs 5,000
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 500000, paymentMode: 'Cash' });

      const totalsAfterPay = await getAggregatedTotals();
      expect(totalsAfterPay.totalIncome).toBe(500000);

      // 2. Reverse
      await request(app)
        .post(`/api/v1/payments/${payRes.body.data.payment._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Accidental cash entry reversal' });

      const totalsAfterRev = await getAggregatedTotals();
      expect(totalsAfterRev.totalIncome).toBe(0);
      expect(totalsAfterRev.netBalance).toBe(0);
    });

    it('permits reversal of a payment even if the member was subsequently deactivated', async () => {
      // 1. Pay Rs 5,000
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 500000, paymentMode: 'Cash' });

      // 2. Deactivate the member
      await Member.findByIdAndUpdate(testMember._id, { status: 'Deactivated' });

      // 3. Reverse payment -> Must succeed (administrative audit correction allowed)
      const revRes = await request(app)
        .post(`/api/v1/payments/${payRes.body.data.payment._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Member resigned and refund/reversal processed' });

      expect(revRes.status).toBe(200);
      expect(revRes.body.success).toBe(true);
    });
  });

  describe('5. Immutability & Reconciliation', () => {
    it('direct document mutation or deletion throws immutable error for Payment, PaymentReversal, and AccountTransaction', async () => {
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 600000, paymentMode: 'Cash' });

      const payment = await Payment.findById(payRes.body.data.payment._id);

      // 1. Direct Payment query mutation throws
      await expect(Payment.updateOne({ _id: payment._id }, { amount: 800000 })).rejects.toThrow(
        /IMMUTABLE_RECORD/
      );
      await expect(Payment.deleteOne({ _id: payment._id })).rejects.toThrow(/IMMUTABLE_RECORD/);

      // 2. Direct Payment document save mutation throws
      payment.notes = 'Tampered notes';
      await expect(payment.save()).rejects.toThrow(/IMMUTABLE_RECORD/);

      // 3. Auto-generated AccountTransaction mutation throws
      const tx = await AccountTransaction.findOne({ relatedPaymentId: payment._id });
      await expect(AccountTransaction.updateOne({ _id: tx._id }, { amount: 800000 })).rejects.toThrow(
        /IMMUTABLE_RECORD/
      );
      await expect(AccountTransaction.deleteOne({ _id: tx._id })).rejects.toThrow(/IMMUTABLE_RECORD/);

      // 4. Reverse payment and test PaymentReversal immutability
      const revRes = await request(app)
        .post(`/api/v1/payments/${payment._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Testing reversal immutability' });

      const rev = await PaymentReversal.findOne({ reversalVoucherNumber: revRes.body.data.reversalVoucherNumber });
      await expect(PaymentReversal.updateOne({ _id: rev._id }, { reason: 'Tampered' })).rejects.toThrow(
        /IMMUTABLE_RECORD/
      );
      await expect(PaymentReversal.deleteOne({ _id: rev._id })).rejects.toThrow(/IMMUTABLE_RECORD/);
    });

    it('no HTTP update or delete endpoints exist for payments or reversals (returns 404)', async () => {
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 600000, paymentMode: 'Cash' });

      const id = payRes.body.data.payment._id;

      const putRes = await request(app)
        .put(`/api/v1/payments/${id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ amount: 800000 });
      expect(putRes.status).toBe(404);

      const delRes = await request(app)
        .delete(`/api/v1/payments/${id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delRes.status).toBe(404);

      const revPutRes = await request(app)
        .put(`/api/v1/payments/${id}/reverse`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Invalid' });
      expect(revPutRes.status).toBe(404);

      const revDelRes = await request(app)
        .delete(`/api/v1/payments/${id}/reverse`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(revDelRes.status).toBe(404);
    });

    it('reconciliation service passes after payments and after reversals', async () => {
      // Step 1: Initial state (amountPaid = 0, no payments)
      let recon = await reconcileSubscription(testSubscription._id);
      expect(recon.matches).toBe(true);
      expect(recon.amountPaid).toBe(0);
      expect(recon.expectedAmountPaid).toBe(0);

      // Step 2: Pay Rs 4,000
      const payRes = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ amount: 400000, paymentMode: 'Cash' });

      recon = await reconcileSubscription(testSubscription._id);
      expect(recon.matches).toBe(true);
      expect(recon.amountPaid).toBe(400000);
      expect(recon.expectedAmountPaid).toBe(400000);

      // Step 3: Reverse the payment
      await request(app)
        .post(`/api/v1/payments/${payRes.body.data.payment._id}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Reconciliation test reversal' });

      recon = await reconcileSubscription(testSubscription._id);
      expect(recon.matches).toBe(true);
      expect(recon.amountPaid).toBe(0);
      expect(recon.expectedAmountPaid).toBe(0);
      expect(recon.activePayments).toBe(0);
      expect(recon.reversedPayments).toBe(1);
    });

    it('verifies reconcile is strictly REPORT-ONLY and NEVER writes or mutates any records', async () => {
      // 1. Create an artificial discrepancy in DB on testSubscription
      await Subscription.collection.updateOne(
        { _id: testSubscription._id },
        { $set: { amountPaid: 888888 } }
      );

      const subBefore = await Subscription.findById(testSubscription._id);
      expect(subBefore.amountPaid).toBe(888888);
      const subUpdatedAtBefore = subBefore.updatedAt.getTime();

      const paymentCountBefore = await Payment.countDocuments();
      const reversalCountBefore = await PaymentReversal.countDocuments();
      const txCountBefore = await AccountTransaction.countDocuments();

      // 2. Call reconcileSubscription and reconcileAllSubscriptions
      const reconSingle = await reconcileSubscription(testSubscription._id);
      expect(reconSingle.matches).toBe(false);
      expect(reconSingle.difference).toBe(888888);

      const reconAll = await reconcileAllSubscriptions();
      expect(reconAll.isHealthy).toBe(false);
      expect(reconAll.mismatchedCount).toBeGreaterThanOrEqual(1);

      // 3. Verify zero writes occurred in MongoDB
      const subAfter = await Subscription.findById(testSubscription._id);
      expect(subAfter.amountPaid).toBe(888888); // NOT modified or auto-fixed
      expect(subAfter.updatedAt.getTime()).toBe(subUpdatedAtBefore);

      expect(await Payment.countDocuments()).toBe(paymentCountBefore);
      expect(await PaymentReversal.countDocuments()).toBe(reversalCountBefore);
      expect(await AccountTransaction.countDocuments()).toBe(txCountBefore);
    });

    it('runs reconcile script via CLI and confirms it prints no member names, phones or emails', async () => {
      const testUri = getTestUri();
      expect(testUri).toBeDefined();

      const serverRoot = path.resolve(__dirname, '..');
      const reconcileScript = path.join(serverRoot, 'scripts', 'reconcile.js');

      // 1. Create a member with sensitive, distinct PII
      const piiMember = await Member.create({
        firstName: 'SecretFirstName',
        lastName: 'PrivateLastName',
        email: 'classified.treasurer@clubtesting.org',
        phone: '+91 99887 76655',
        membershipType: 'Life',
        status: 'Active',
        joinedDate: new Date('2020-01-01')
      });

      const piiSub = await Subscription.create({
        memberId: piiMember._id,
        planId: testPlan._id,
        title: 'Special Dues Plan',
        fiscalYear: testPlan.fiscalYear,
        amountPayable: testPlan.amountPayable,
        amountPaid: 77777, // Artificial mismatch (no payments recorded)
        startDate: testPlan.startDate,
        endDate: testPlan.endDate,
        dueDate: testPlan.endDate
      });

      // 2. Run CLI reconcile script. Since mismatch exists, it must exit non-zero (code 1)
      let cliError = null;
      try {
        await execFileAsync(
          process.execPath,
          [reconcileScript],
          {
            cwd: serverRoot,
            env: {
              ...process.env,
              MONGODB_URI: testUri
            }
          }
        );
      } catch (err) {
        cliError = err;
      }

      expect(cliError).not.toBeNull();
      expect(cliError.code).toBe(1);

      const combinedOutput = `${cliError.stdout || ''}\n${cliError.stderr || ''}`;

      // Verify the script identified the discrepancy and output report
      expect(combinedOutput).toContain(String(piiSub._id));
      expect(combinedOutput).toContain('77777');

      // Verify strict PII redaction: NO member names, phones, or emails
      expect(combinedOutput).not.toContain('SecretFirstName');
      expect(combinedOutput).not.toContain('PrivateLastName');
      expect(combinedOutput).not.toContain('classified.treasurer@clubtesting.org');
      expect(combinedOutput).not.toContain('+91 99887 76655');
      expect(combinedOutput).not.toContain('Rajesh');
      expect(combinedOutput).not.toContain('Kumar');
      expect(combinedOutput).not.toContain('rajesh.kumar@example.org');

      // 3. Fix discrepancy and re-run: must exit 0 with clean pass
      await Subscription.collection.updateOne(
        { _id: piiSub._id },
        { $set: { amountPaid: 0 } }
      );

      const successRun = await execFileAsync(
        process.execPath,
        [reconcileScript],
        {
          cwd: serverRoot,
          env: {
            ...process.env,
            MONGODB_URI: testUri
          }
        }
      );

      expect(successRun.stdout).toContain('ALL RECORDS MATCH');
      expect(successRun.stdout).not.toContain('SecretFirstName');
      expect(successRun.stdout).not.toContain('PrivateLastName');
      expect(successRun.stdout).not.toContain('classified.treasurer@clubtesting.org');
      expect(successRun.stdout).not.toContain('+91 99887 76655');
    });
  });

  describe('6. RBAC Permissions Matrix', () => {
    let paymentId;

    beforeEach(async () => {
      const pay = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ amount: 300000, paymentMode: 'Cash' });
      paymentId = pay.body.data.payment._id;
    });

    it('Super Admin can pay, read receipt, and reverse', async () => {
      // Read receipt
      const r1 = await request(app)
        .get(`/api/v1/payments/${paymentId}/receipt`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(r1.status).toBe(200);

      // Reverse
      const r2 = await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Super Admin reversal authorization' });
      expect(r2.status).toBe(200);
    });

    it('Accounts Manager can pay, read receipt, and reverse', async () => {
      const r1 = await request(app)
        .get(`/api/v1/payments/${paymentId}/receipt`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(r1.status).toBe(200);

      const r2 = await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ reason: 'Treasurer reversal' });
      expect(r2.status).toBe(200);
    });

    it('Club Admin can read receipts but gets 403 on create payment and reverse', async () => {
      // Read receipt -> 200
      const r1 = await request(app)
        .get(`/api/v1/payments/${paymentId}/receipt`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(r1.status).toBe(200);

      // Create payment -> 403
      const r2 = await request(app)
        .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ amount: 100000, paymentMode: 'Cash' });
      expect(r2.status).toBe(403);

      // Reverse -> 403
      const r3 = await request(app)
        .post(`/api/v1/payments/${paymentId}/reverse`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ reason: 'Club Admin cannot reverse' });
      expect(r3.status).toBe(403);
    });

    it('Project Manager and Content Manager get 403 on all payment endpoints', async () => {
      for (const token of [projectManagerToken, contentManagerToken]) {
        // Read receipt -> 403
        const r1 = await request(app)
          .get(`/api/v1/payments/${paymentId}/receipt`)
          .set('Authorization', `Bearer ${token}`);
        expect(r1.status).toBe(403);

        // Create payment -> 403
        const r2 = await request(app)
          .post(`/api/v1/subscriptions/${testSubscription._id}/payments`)
          .set('Authorization', `Bearer ${token}`)
          .send({ amount: 100000, paymentMode: 'Cash' });
        expect(r2.status).toBe(403);

        // Reverse -> 403
        const r3 = await request(app)
          .post(`/api/v1/payments/${paymentId}/reverse`)
          .set('Authorization', `Bearer ${token}`)
          .send({ reason: 'Unauthorized reversal' });
        expect(r3.status).toBe(403);
      }
    });
  });
});
