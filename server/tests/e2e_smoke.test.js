import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Member,
  SubscriptionPlan,
  Subscription,
  Payment,
  PaymentReversal,
  Project,
  Enquiry,
  AccountTransaction
} from '../src/models/index.js';

describe('End-to-End Smoke Test Suite (PRD Acceptance Flow)', () => {
  let superAdminToken;
  let newPassword = 'NewStrongPassword123!';
  let createdMemberId;
  let createdPlanId;
  let createdSubscriptionId;
  let createdPaymentId;
  let createdReceiptNumber;
  let createdProjectId;

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  // 1. LOGIN
  it('Step 1: Initial login succeeds with seeded credentials and returns mustChangePassword = true', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.mustChangePassword).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();

    superAdminToken = res.body.data.accessToken;
  });

  // 2. FORCED PASSWORD CHANGE
  it('Step 2: mustChangePassword gate blocks protected routes until password is changed', async () => {
    // Attempt accessing members -> blocked with 403 PASSWORD_CHANGE_REQUIRED
    const blockedRes = await request(app)
      .get('/api/v1/members')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // Change password via /auth/change-password
    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        currentPassword: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!',
        newPassword
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.success).toBe(true);

    // Re-authenticate with new password
    const newLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: newPassword
      });

    expect(newLoginRes.status).toBe(200);
    expect(newLoginRes.body.data.user.mustChangePassword).toBe(false);
    superAdminToken = newLoginRes.body.data.accessToken;

    // Now protected routes succeed
    const allowedRes = await request(app)
      .get('/api/v1/members')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(allowedRes.status).toBe(200);
  });

  // 3. CREATE MEMBER
  it('Step 3: Creates a new active club member', async () => {
    const res = await request(app)
      .post('/api/v1/members')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        firstName: 'Rajesh',
        lastName: 'Sharma',
        title: 'Dr.',
        phone: '+91 98450 11223',
        email: 'rajesh.sharma@example.com',
        clubRole: 'Director',
        businessName: 'Apex Health Systems',
        businessClassification: 'Healthcare',
        isApprovedForWebsite: true
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('_id');
    expect(res.body.data.status).toBe('Active');

    createdMemberId = res.body.data._id;
  });

  // 4. CREATE PLAN
  it('Step 4: Creates an annual subscription plan with integer paise amounts', async () => {
    const res = await request(app)
      .post('/api/v1/subscription-plans')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        title: 'Annual Regular 2026-27',
        fiscalYear: '2026-27',
        amountPayable: 1000000, // Rs 10,000.00
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        cycle: 'Annual',
        description: 'Full membership dues for 2026-27'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.amountPayable).toBe(1000000);

    createdPlanId = res.body.data._id;
  });

  // 5. ASSIGN PLAN
  it('Step 5: Assigns member to subscription plan with dynamic Pending status', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        planId: createdPlanId,
        memberIds: [createdMemberId],
        dueDate: '2026-05-31'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.created.length).toBe(1);

    const sub = res.body.data.created[0];
    expect(sub.amountPayable).toBe(1000000);
    expect(sub.amountPaid).toBe(0);
    expect(sub.balance).toBe(1000000);
    expect(sub.status).toBe('Pending');

    createdSubscriptionId = sub._id;
  });

  // 6. RECORD PAYMENT
  it('Step 6: Records a payment in integer paise and receives sequential receipt number', async () => {
    const res = await request(app)
      .post(`/api/v1/subscriptions/${createdSubscriptionId}/payments`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        amount: 600000, // Rs 6,000.00 partial payment
        paymentMode: 'Bank Transfer',
        paymentDate: '2026-04-15',
        notes: 'NEFT ref: N123456789'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('receiptNumber');
    expect(res.body.data.receiptNumber).toMatch(/^REC-\d{4}-\d{5}$/);
    expect(res.body.data.amount).toBe(600000);
    expect(res.body.data.balance).toBe(400000);
    expect(res.body.data.subscriptionStatus).toBe('Partial');

    createdPaymentId = res.body.data.payment._id;
    createdReceiptNumber = res.body.data.receiptNumber;
  });

  // 7. PRINT RECEIPT
  it('Step 7: Fetches printable receipt details with exact receipt number', async () => {
    const res = await request(app)
      .get(`/api/v1/payments/${createdPaymentId}/receipt`)
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.receiptNumber).toBe(createdReceiptNumber);
    expect(res.body.data.amount).toBe(600000);
    expect(res.body.data.member.name).toBe('Rajesh Sharma');
  });

  // 8. REVERSE PAYMENT
  it('Step 8: Reverses payment, decrements amountPaid, and generates reversal voucher', async () => {
    const res = await request(app)
      .post(`/api/v1/payments/${createdPaymentId}/reverse`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        reason: 'Cheque returned unpaid by drawee bank'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('reversalVoucherNumber');
    expect(res.body.data.reversalVoucherNumber).toMatch(/^REV-\d{4}-\d{5}$/);
    expect(res.body.data.subscriptionStatus).toBe('Pending');

    // Verify subscription status and balance restored
    const subRes = await request(app)
      .get(`/api/v1/subscriptions/${createdSubscriptionId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.amountPaid).toBe(0);
    expect(subRes.body.data.balance).toBe(1000000);
    expect(subRes.body.data.status).toBe('Pending');
  });

  // 9. CREATE PROJECT
  it('Step 9: Creates a community project with chairman and impact targets', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        title: 'Solar Lighting for Rural Schools',
        category: 'Community Service',
        description: '<p>Installing clean solar electricity panels across 10 rural schools.</p>',
        chairmanId: createdMemberId,
        startDate: '2026-08-01',
        endDate: '2026-08-15',
        startTime: '09:00',
        endTime: '17:00',
        venue: 'Taluka Primary Schools',
        beneficiaryCount: 2500,
        manHours: 120,
        isApprovedForWebsite: false
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isApprovedForWebsite).toBe(false);

    createdProjectId = res.body.data._id;
  });

  // 10. APPROVE PROJECT
  it('Step 10: Approves project for public website showcase', async () => {
    const res = await request(app)
      .put(`/api/v1/projects/${createdProjectId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        isApprovedForWebsite: true
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isApprovedForWebsite).toBe(true);
  });

  // 11. SEE IT ON PUBLIC SITE
  it('Step 11: Public unauthenticated endpoint immediately serves the approved project', async () => {
    const res = await request(app)
      .get(`/api/v1/public/projects/${createdProjectId}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.title).toBe('Solar Lighting for Rural Schools');
    expect(res.body.data.chairmanName).toBe('Rajesh Sharma');
    expect(res.body.data.beneficiaryCount).toBe(2500);

    // Guaranteed sanitization: no internal budgets or IDs leaked
    expect(res.body.data).not.toHaveProperty('budgetedIncome');
    expect(res.body.data).not.toHaveProperty('budgetedExpense');
    expect(res.body.data).not.toHaveProperty('chairmanId');
  });

  // 12. SUBMIT ENQUIRY
  it('Step 12: Ingests public visitor enquiry with honeypot verification', async () => {
    const res = await request(app)
      .post('/api/v1/public/enquiry')
      .send({
        name: 'Sunil Gavaskar',
        email: 'sunil.visitor@example.com',
        phone: '+91 99887 76655',
        subject: 'Corporate Sponsorship',
        message: 'Our company would like to fund the solar initiative.',
        website_hp: ''
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Enquiry submitted successfully.');
    // Zero database IDs or echoed fields returned to visitor
    expect(res.body).not.toHaveProperty('data');
  });

  // 13. SEE IT IN THE INBOX
  it('Step 13: Staff inbox reflects the visitor enquiry with status New', async () => {
    const res = await request(app)
      .get('/api/v1/enquiries')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const enquiry = res.body.data.find((e) => e.email === 'sunil.visitor@example.com');
    expect(enquiry).toBeDefined();
    expect(enquiry.name).toBe('Sunil Gavaskar');
    expect(enquiry.subject).toBe('Corporate Sponsorship');
    expect(enquiry.status).toBe('New');
  });
});
