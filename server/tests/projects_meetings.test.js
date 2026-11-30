import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  Project,
  Meeting,
  AccountTransaction
} from '../src/models/index.js';
import { sanitizeTipTapHtml } from '../src/utils/sanitizer.js';

describe('Task 6: Projects and Meetings (Backend)', () => {
  let superAdminToken;
  let clubAdminToken;
  let projectManagerToken;
  let accountsManagerToken;
  let contentManagerToken;
  let adminUserId;
  let projectManagerUserId;

  let activeMember1;
  let activeMember2;
  let deactivatedMember;
  let pmMember;

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();

    // 1. Authenticate Super Admin and clear mustChangePassword
    const adminUser = await User.findOne({ email: 'admin@ourclub.org' });
    adminUser.mustChangePassword = false;
    await adminUser.save();
    adminUserId = adminUser._id;

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ourclub.org', password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!' });
    superAdminToken = saLogin.body.data.accessToken;

    // 2. Create and authenticate role users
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

    const ca = await createAndAuthUser('ca_proj@ourclub.org', 'Club Admin');
    clubAdminToken = ca.token;

    const pm = await createAndAuthUser('pm_proj@ourclub.org', 'Project Manager');
    projectManagerToken = pm.token;
    projectManagerUserId = pm.user._id;

    const am = await createAndAuthUser('am_proj@ourclub.org', 'Accounts Manager');
    accountsManagerToken = am.token;

    const cm = await createAndAuthUser('cm_proj@ourclub.org', 'Content Manager');
    contentManagerToken = cm.token;
  });

  afterAll(async () => {
    await clearTestDb();
    await disconnectTestDb();
  });

  beforeEach(async () => {
    // Clear collections for test isolation
    await Project.collection.deleteMany({});
    await Meeting.collection.deleteMany({});
    await AccountTransaction.collection.deleteMany({});
    await Member.collection.deleteMany({});

    // Seed test members
    activeMember1 = await Member.create({
      firstName: 'Ramesh',
      lastName: 'Babu',
      email: 'ramesh.babu@testclub.org',
      phone: '+91 98450 11111',
      membershipType: 'Regular',
      status: 'Active'
    });

    activeMember2 = await Member.create({
      firstName: 'Suresh',
      lastName: 'Raina',
      email: 'suresh.raina@testclub.org',
      phone: '+91 98450 22222',
      membershipType: 'Regular',
      status: 'Active'
    });

    deactivatedMember = await Member.create({
      firstName: 'Kapil',
      lastName: 'Dev',
      email: 'kapil.dev@testclub.org',
      phone: '+91 98450 33333',
      membershipType: 'Life',
      status: 'Deactivated',
      deactivationReason: 'Resigned'
    });

    pmMember = await Member.create({
      firstName: 'Project',
      lastName: 'Leader',
      email: 'pm_proj@ourclub.org',
      phone: '+91 98450 44444',
      membershipType: 'Regular',
      status: 'Active'
    });
  });

  describe('1. HTML Sanitization Utility', () => {
    it('strips script, iframe, onerror, javascript: links, style, and unauthorized image sources', () => {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
      const maliciousHtml = `
        <script>alert('xss')</script>
        <p style="color:red; font-size:20px;" onclick="malicious()">Safe text</p>
        <iframe src="https://evil.com"></iframe>
        <a href="javascript:alert(1)">Click Malicious</a>
        <a href="https://example.org">Legitimate Link</a>
        <a href="mailto:contact@club.org">Email Us</a>
        <img src="https://evil.com/hacker.jpg" onerror="alert(1)" />
        <img src="https://res.cloudinary.com/${cloudName}/image/upload/v1234/safe.jpg" alt="Valid Image" />
      `;

      const clean = sanitizeTipTapHtml(maliciousHtml);

      expect(clean).not.toContain('<script');
      expect(clean).not.toContain('<iframe');
      expect(clean).not.toContain('style=');
      expect(clean).not.toContain('onclick=');
      expect(clean).not.toContain('onerror=');
      expect(clean).not.toContain('javascript:');
      expect(clean).not.toContain('https://evil.com');

      expect(clean).toContain('<p>Safe text</p>');
      expect(clean).toContain('<a href="https://example.org" rel="noopener noreferrer">Legitimate Link</a>');
      expect(clean).toContain('<a href="mailto:contact@club.org">Email Us</a>');
      expect(clean).toContain(`src="https://res.cloudinary.com/${cloudName}/image/upload/v1234/safe.jpg"`);
    });
  });

  describe('2. Projects: Creation, Validation & Website Approval RBAC', () => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
    const validProjectPayload = () => ({
      title: 'Water Filtration Camp',
      category: 'Community Health',
      description: '<p>Installing <b>five</b> water filters in rural schools.</p>',
      chairmanId: activeMember1._id.toString(),
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      startTime: '10:00',
      endTime: '16:00',
      venue: 'Kolar Rural District',
      status: 'Upcoming',
      recurringSchedule: 'None',
      remarks: 'Internal funding secured',
      beneficiaryCount: 1500,
      manHours: 120,
      sponsors: [{ name: 'Acme Corp', logoUrl: '', description: 'Corporate Sponsor' }],
      budgetedIncome: 5000000,
      budgetedExpense: 3500000,
      photos: [`https://res.cloudinary.com/${cloudName}/image/upload/v1/p1.jpg`],
      documents: [`https://res.cloudinary.com/${cloudName}/image/upload/v1/doc1.pdf`]
    });

    it('Project Manager creates a project; isApprovedForWebsite defaults to false', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send(validProjectPayload());

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Water Filtration Camp');
      expect(res.body.data.isApprovedForWebsite).toBe(false);
      expect(res.body.data.beneficiaryCount).toBe(1500);
      expect(res.body.data.manHours).toBe(120);
      expect(res.body.data.budgetedIncome).toBe(5000000);
      expect(res.body.data.budgetedExpense).toBe(3500000);
      expect(res.body.data.actualIncome).toBe(0);
      expect(res.body.data.actualExpense).toBe(0);
    });

    it('rejects Project Manager attempting to set isApprovedForWebsite: true with 403 CANNOT_APPROVE_PROJECT', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          ...validProjectPayload(),
          isApprovedForWebsite: true
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CANNOT_APPROVE_PROJECT');
    });

    it('Club Admin and Super Admin can create and approve projects directly', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          ...validProjectPayload(),
          title: 'Admin Approved Project',
          isApprovedForWebsite: true
        });

      expect(res.status).toBe(201);
      expect(res.body.data.isApprovedForWebsite).toBe(true);
    });

    it('rejects creation when Chairman is not found or is Deactivated', async () => {
      // 1. Unknown chairman
      const resUnknown = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          ...validProjectPayload(),
          chairmanId: '6739f82d1a2b3c4d5e6f7c99'
        });
      expect(resUnknown.status).toBe(404);
      expect(resUnknown.body.error.code).toBe('CHAIRMAN_NOT_FOUND');

      // 2. Deactivated member
      const resDeact = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          ...validProjectPayload(),
          chairmanId: deactivatedMember._id.toString()
        });
      expect(resDeact.status).toBe(422);
      expect(resDeact.body.error.code).toBe('CHAIRMAN_MUST_BE_ACTIVE');
    });

    it('rejects invalid inputs: invalid time format, negative numbers, float paise, non-Cloudinary URLs, and inverted dates', async () => {
      // Invalid time format
      const badTime = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validProjectPayload(), startTime: '25:99' });
      expect(badTime.status).toBe(400);

      // Negative beneficiaryCount
      const negBeneficiary = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validProjectPayload(), beneficiaryCount: -5 });
      expect(negBeneficiary.status).toBe(400);

      // Float paise for budget
      const floatPaise = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validProjectPayload(), budgetedExpense: 5000.75 });
      expect(floatPaise.status).toBe(400);

      // Inverted dates (endDate < startDate)
      const badDates = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validProjectPayload(), startDate: '2026-12-15', endDate: '2026-12-01' });
      expect(badDates.status).toBe(400);

      // Non-Cloudinary photo
      const badPhoto = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validProjectPayload(), photos: ['https://evil.com/fake.png'] });
      expect(badPhoto.status).toBe(400);
    });

    it('validates manHours: accepts 0, integers, and up to 2 decimal places, rejects negative and >2 decimals', async () => {
      // 1. Accepts 2 decimal places (e.g. 25.75)
      const resDec = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...validProjectPayload(), title: 'Decimal ManHours', manHours: 25.75 });
      expect(resDec.status).toBe(201);
      expect(resDec.body.data.manHours).toBe(25.75);

      // 2. Rejects negative manHours (-1)
      const resNeg = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...validProjectPayload(), title: 'Negative ManHours', manHours: -1 });
      expect(resNeg.status).toBe(400);

      // 3. Rejects > 2 decimal places (e.g. 12.345)
      const resTriDec = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ ...validProjectPayload(), title: 'Tri Decimal ManHours', manHours: 12.345 });
      expect(resTriDec.status).toBe(400);
    });

    it('rejects endTime before or equal to startTime on the same date for projects and meetings', async () => {
      // 1. Project on same date with endTime earlier than startTime
      const badProjTime = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          ...validProjectPayload(),
          startDate: '2026-12-05',
          endDate: '2026-12-05',
          startTime: '16:00',
          endTime: '10:00'
        });
      expect(badProjTime.status).toBe(400);

      // 2. Project on same date with valid endTime > startTime
      const goodProjTime = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          ...validProjectPayload(),
          title: 'Valid Same-Day Times',
          startDate: '2026-12-05',
          endDate: '2026-12-05',
          startTime: '10:00',
          endTime: '16:00'
        });
      expect(goodProjTime.status).toBe(201);
    });

    it('sanitizes malicious rich-text in project description before saving', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          ...validProjectPayload(),
          description: '<p>Service Camp</p><script>alert(1)</script><img src="https://evil.com/x.jpg" onerror="alert(1)" />'
        });

      expect(res.status).toBe(201);
      expect(res.body.data.description).toContain('<p>Service Camp</p>');
      expect(res.body.data.description).not.toContain('<script');
      expect(res.body.data.description).not.toContain('evil.com');
    });
  });

  describe('3. Projects: Financial Ledger Link & Derived Actuals', () => {
    let projectId;

    beforeEach(async () => {
      const proj = await Project.create({
        title: 'Civic Health Mission',
        description: 'Health screening camp',
        chairmanId: activeMember1._id,
        startDate: new Date('2026-12-01'),
        endDate: new Date('2026-12-02'),
        venue: 'Town Hall',
        budgetedIncome: 1000000,
        budgetedExpense: 500000,
        isApprovedForWebsite: false,
        isDeleted: false
      });
      projectId = proj._id;

      // 1. Project Income: Rs 10,000 (1,000,000 paise)
      await AccountTransaction.create({
        type: 'Income',
        category: 'Project',
        amount: 1000000,
        transactionDate: new Date('2026-12-01'),
        description: 'Corporate CSR Grant',
        paymentMode: 'Bank Transfer',
        relatedProjectId: projectId,
        isReversal: false,
        isAutoGenerated: false,
        createdBy: adminUserId
      });

      // 2. Reversal of Rs 2,000 income (200,000 paise)
      await AccountTransaction.create({
        type: 'Income',
        category: 'Project',
        amount: 200000,
        transactionDate: new Date('2026-12-02'),
        description: 'Partial Grant Refund',
        paymentMode: 'Bank Transfer',
        relatedProjectId: projectId,
        isReversal: true,
        isAutoGenerated: false,
        createdBy: adminUserId
      });

      // 3. Project Expense: Rs 5,000 (500,000 paise)
      await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 500000,
        transactionDate: new Date('2026-12-01'),
        description: 'Medical Supplies Purchase',
        paymentMode: 'Bank Transfer',
        relatedProjectId: projectId,
        isReversal: false,
        isAutoGenerated: false,
        createdBy: adminUserId
      });

      // 4. Reversal of Rs 1,000 expense (100,000 paise)
      await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 100000,
        transactionDate: new Date('2026-12-02'),
        description: 'Medicine Supplier Credit Note',
        paymentMode: 'Bank Transfer',
        relatedProjectId: projectId,
        isReversal: true,
        isAutoGenerated: false,
        createdBy: adminUserId
      });
    });

    it('computes actualIncome (8,000) and actualExpense (4,000) net of reversals dynamically', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.actualIncome).toBe(800000); // 1,000,000 - 200,000
      expect(res.body.data.actualExpense).toBe(400000); // 500,000 - 100,000

      // Verify that neither actualIncome nor actualExpense is stored in MongoDB document
      const rawInMongo = await Project.findById(projectId).lean();
      expect(rawInMongo.actualIncome).toBeUndefined();
      expect(rawInMongo.actualExpense).toBeUndefined();
    });

    it('omits actualIncome and actualExpense for Content Manager (lacks accounts:read)', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.actualIncome).toBeUndefined();
      expect(res.body.data.actualExpense).toBeUndefined();
    });

    it('lists projects with status, search, and isApprovedForWebsite filters', async () => {
      await Project.create({
        title: 'River Cleanup Drive',
        description: 'Cleaning banks of local river',
        chairmanId: activeMember2._id,
        startDate: new Date('2026-11-01'),
        endDate: new Date('2026-11-02'),
        venue: 'Riverfront',
        status: 'Completed',
        isApprovedForWebsite: true,
        isDeleted: false
      });

      // Filter by status=Completed
      const resCompleted = await request(app)
        .get('/api/v1/projects?status=Completed')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(resCompleted.status).toBe(200);
      expect(resCompleted.body.data).toHaveLength(1);
      expect(resCompleted.body.data[0].title).toBe('River Cleanup Drive');

      // Filter by search=River
      const resSearch = await request(app)
        .get('/api/v1/projects?search=river')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(resSearch.status).toBe(200);
      expect(resSearch.body.data).toHaveLength(1);

      // Filter by isApprovedForWebsite=true
      const resApproved = await request(app)
        .get('/api/v1/projects?isApprovedForWebsite=true')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(resApproved.status).toBe(200);
      expect(resApproved.body.data).toHaveLength(1);
    });
  });

  describe('4. Projects: Update, Soft Delete & Website Approval Lock', () => {
    let projectId;

    beforeEach(async () => {
      const proj = await Project.create({
        title: 'Youth Sports League',
        description: 'Annual inter-school football tourney',
        chairmanId: activeMember1._id,
        startDate: new Date('2026-12-10'),
        endDate: new Date('2026-12-20'),
        venue: 'Stadium Ground',
        isApprovedForWebsite: false,
        isDeleted: false,
        createdBy: projectManagerUserId
      });
      projectId = proj._id;
    });

    it('Project Manager can update unapproved project details', async () => {
      const res = await request(app)
        .put(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          venue: 'National Sports Arena',
          manHours: 85
        });

      expect(res.status).toBe(200);
      expect(res.body.data.venue).toBe('National Sports Arena');
      expect(res.body.data.manHours).toBe(85);
    });

    it('rejects Project Manager attempting to approve project (403 CANNOT_APPROVE_PROJECT)', async () => {
      const res = await request(app)
        .put(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({
          isApprovedForWebsite: true
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CANNOT_APPROVE_PROJECT');
    });

    it('Club Admin approves project; subsequent Project Manager modification is blocked (403 PROJECT_LOCKED_APPROVED)', async () => {
      // 1. Club Admin approves
      const approveRes = await request(app)
        .put(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ isApprovedForWebsite: true });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.isApprovedForWebsite).toBe(true);

      // 2. Project Manager attempts edit on approved project
      const pmEditRes = await request(app)
        .put(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ venue: 'Unauthorized Change' });

      expect(pmEditRes.status).toBe(403);
      expect(pmEditRes.body.error.code).toBe('PROJECT_LOCKED_APPROVED');
    });

    it('Project Manager cannot soft-delete an approved project (403 PROJECT_LOCKED_APPROVED)', async () => {
      // 1. Mark approved
      await Project.findByIdAndUpdate(projectId, { isApprovedForWebsite: true });

      // 2. Project Manager attempts delete
      const delRes = await request(app)
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(delRes.status).toBe(403);
      expect(delRes.body.error.code).toBe('PROJECT_LOCKED_APPROVED');
    });

    it('Project Manager cannot edit or soft-delete a project created and chaired by someone else (403 FORBIDDEN)', async () => {
      const otherProj = await Project.create({
        title: 'Other Unapproved Project',
        description: 'Other description',
        chairmanId: activeMember1._id,
        startDate: new Date('2026-12-10'),
        endDate: new Date('2026-12-20'),
        venue: 'Other Venue',
        isApprovedForWebsite: false,
        isDeleted: false,
        createdBy: adminUserId
      });

      // Edit attempt
      const editRes = await request(app)
        .put(`/api/v1/projects/${otherProj._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ venue: 'Unauthorized Venue' });
      expect(editRes.status).toBe(403);
      expect(editRes.body.error.code).toBe('FORBIDDEN');

      // Delete attempt
      const delRes = await request(app)
        .delete(`/api/v1/projects/${otherProj._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(delRes.status).toBe(403);
      expect(delRes.body.error.code).toBe('FORBIDDEN');
    });

    it('Project Manager can edit and soft-delete an unapproved project they chair (even if created by someone else)', async () => {
      const chairProj = await Project.create({
        title: 'PM Chaired Project',
        description: 'Chaired project description',
        chairmanId: pmMember._id,
        startDate: new Date('2026-12-10'),
        endDate: new Date('2026-12-20'),
        venue: 'Original Venue',
        isApprovedForWebsite: false,
        isDeleted: false,
        createdBy: adminUserId
      });

      // Edit
      const editRes = await request(app)
        .put(`/api/v1/projects/${chairProj._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ venue: 'Chaired Venue Updated' });
      expect(editRes.status).toBe(200);
      expect(editRes.body.data.venue).toBe('Chaired Venue Updated');

      // Delete
      const delRes = await request(app)
        .delete(`/api/v1/projects/${chairProj._id}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });

    it('TipTap HTML sanitization runs on PUT update for project description', async () => {
      const pRes = await request(app)
        .put(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          description: '<p>Updated description</p><script>alert("hack")</script><iframe src="https://evil.com"></iframe>'
        });
      expect(pRes.status).toBe(200);
      expect(pRes.body.data.description).toContain('<p>Updated description</p>');
      expect(pRes.body.data.description).not.toContain('<script');
      expect(pRes.body.data.description).not.toContain('<iframe');
    });

    it('soft deletes project: excludes from lists and details, but retains MongoDB document and ledger entries', async () => {
      // Link a financial transaction to this project
      await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 250000,
        transactionDate: new Date('2026-12-10'),
        description: 'Trophies and Medals',
        paymentMode: 'Cash',
        relatedProjectId: projectId,
        isReversal: false,
        isAutoGenerated: false,
        createdBy: adminUserId
      });

      // Soft delete via DELETE /api/v1/projects/:id
      const delRes = await request(app)
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);

      // GET /projects must exclude deleted project
      const listRes = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(listRes.body.data).toHaveLength(0);

      // GET /projects/:id returns 404
      const getRes = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(getRes.status).toBe(404);

      // Direct MongoDB check: document exists with isDeleted = true
      const rawProj = await Project.findById(projectId);
      expect(rawProj).toBeDefined();
      expect(rawProj.isDeleted).toBe(true);

      // Ledger entry remains intact
      const tx = await AccountTransaction.findOne({ relatedProjectId: projectId });
      expect(tx).toBeDefined();
      expect(tx.amount).toBe(250000);
    });

    describe('Server-Computed canEdit and canDelete booleans per role', () => {
      let pmOwnedUnapproved;
      let pmOwnedApproved;
      let otherUserUnapproved;

      beforeEach(async () => {
        // Project 1: Unapproved, created by Project Manager
        pmOwnedUnapproved = await Project.create({
          title: 'PM Owned Unapproved Project',
          description: '<p>Initiative narrative</p>',
          chairmanId: activeMember1._id,
          startDate: new Date('2026-11-01'),
          endDate: new Date('2026-11-15'),
          venue: 'Sector 5 Community Hall',
          status: 'Upcoming',
          isApprovedForWebsite: false,
          isDeleted: false,
          createdBy: projectManagerUserId
        });

        // Project 2: Approved, created by Project Manager
        pmOwnedApproved = await Project.create({
          title: 'PM Owned Approved Project',
          description: '<p>Initiative narrative</p>',
          chairmanId: activeMember1._id,
          startDate: new Date('2026-11-01'),
          endDate: new Date('2026-11-15'),
          venue: 'Sector 5 Community Hall',
          status: 'Upcoming',
          isApprovedForWebsite: true,
          isDeleted: false,
          createdBy: projectManagerUserId
        });

        // Project 3: Unapproved, created and chaired by someone else
        otherUserUnapproved = await Project.create({
          title: 'Other Unapproved Project',
          description: '<p>Initiative narrative</p>',
          chairmanId: activeMember2._id,
          startDate: new Date('2026-11-01'),
          endDate: new Date('2026-11-15'),
          venue: 'Sector 6 Community Hall',
          status: 'Upcoming',
          isApprovedForWebsite: false,
          isDeleted: false,
          createdBy: adminUserId
        });
      });

      it('Super Admin gets canEdit: true and canDelete: true across all projects in list and detail', async () => {
        const detailRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedApproved._id}`)
          .set('Authorization', `Bearer ${superAdminToken}`);
        expect(detailRes.status).toBe(200);
        expect(detailRes.body.data.canEdit).toBe(true);
        expect(detailRes.body.data.canDelete).toBe(true);

        const listRes = await request(app)
          .get('/api/v1/projects')
          .set('Authorization', `Bearer ${superAdminToken}`);
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.every((p) => p.canEdit === true && p.canDelete === true)).toBe(true);
      });

      it('Club Admin gets canEdit: true and canDelete: true across all projects', async () => {
        const detailRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedApproved._id}`)
          .set('Authorization', `Bearer ${clubAdminToken}`);
        expect(detailRes.status).toBe(200);
        expect(detailRes.body.data.canEdit).toBe(true);
        expect(detailRes.body.data.canDelete).toBe(true);

        const listRes = await request(app)
          .get('/api/v1/projects')
          .set('Authorization', `Bearer ${clubAdminToken}`);
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.every((p) => p.canEdit === true && p.canDelete === true)).toBe(true);
      });

      it('Project Manager: canEdit/canDelete are true ONLY for unapproved projects they own or chair', async () => {
        // 1. Unapproved project owned by PM -> canEdit: true, canDelete: true
        const unapprovedRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedUnapproved._id}`)
          .set('Authorization', `Bearer ${projectManagerToken}`);
        expect(unapprovedRes.status).toBe(200);
        expect(unapprovedRes.body.data.canEdit).toBe(true);
        expect(unapprovedRes.body.data.canDelete).toBe(true);

        // 2. Approved project owned by PM -> canEdit: false, canDelete: false (approval lock)
        const approvedRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedApproved._id}`)
          .set('Authorization', `Bearer ${projectManagerToken}`);
        expect(approvedRes.status).toBe(200);
        expect(approvedRes.body.data.canEdit).toBe(false);
        expect(approvedRes.body.data.canDelete).toBe(false);

        // 3. Unapproved project owned and chaired by other -> canEdit: false, canDelete: false
        const otherRes = await request(app)
          .get(`/api/v1/projects/${otherUserUnapproved._id}`)
          .set('Authorization', `Bearer ${projectManagerToken}`);
        expect(otherRes.status).toBe(200);
        expect(otherRes.body.data.canEdit).toBe(false);
        expect(otherRes.body.data.canDelete).toBe(false);

        // 4. List endpoint also projects canEdit and canDelete correctly for PM
        const listRes = await request(app)
          .get('/api/v1/projects')
          .set('Authorization', `Bearer ${projectManagerToken}`);
        expect(listRes.status).toBe(200);
        const itemUnapproved = listRes.body.data.find((p) => p._id === String(pmOwnedUnapproved._id));
        const itemApproved = listRes.body.data.find((p) => p._id === String(pmOwnedApproved._id));
        const itemOther = listRes.body.data.find((p) => p._id === String(otherUserUnapproved._id));

        expect(itemUnapproved.canEdit).toBe(true);
        expect(itemUnapproved.canDelete).toBe(true);
        expect(itemApproved.canEdit).toBe(false);
        expect(itemApproved.canDelete).toBe(false);
        expect(itemOther.canEdit).toBe(false);
        expect(itemOther.canDelete).toBe(false);
      });

      it('Accounts Manager (has projects:read but no update/delete) gets canEdit: false and canDelete: false', async () => {
        const detailRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedUnapproved._id}`)
          .set('Authorization', `Bearer ${accountsManagerToken}`);
        expect(detailRes.status).toBe(200);
        expect(detailRes.body.data.canEdit).toBe(false);
        expect(detailRes.body.data.canDelete).toBe(false);

        const listRes = await request(app)
          .get('/api/v1/projects')
          .set('Authorization', `Bearer ${accountsManagerToken}`);
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.every((p) => p.canEdit === false && p.canDelete === false)).toBe(true);
      });

      it('Content Manager (has projects:read but no update/delete) gets canEdit: false and canDelete: false', async () => {
        const detailRes = await request(app)
          .get(`/api/v1/projects/${pmOwnedUnapproved._id}`)
          .set('Authorization', `Bearer ${contentManagerToken}`);
        expect(detailRes.status).toBe(200);
        expect(detailRes.body.data.canEdit).toBe(false);
        expect(detailRes.body.data.canDelete).toBe(false);

        const listRes = await request(app)
          .get('/api/v1/projects')
          .set('Authorization', `Bearer ${contentManagerToken}`);
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.every((p) => p.canEdit === false && p.canDelete === false)).toBe(true);
      });
    });
  });

  describe('5. Meetings: Creation, Minutes Sanitization & Attendance Checklist', () => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
    const validMeetingPayload = () => ({
      title: 'Weekly Fellowship Meeting #15',
      meetingType: 'Regular',
      meetingDate: '2026-11-25',
      startTime: '19:00',
      endTime: '21:00',
      venue: 'Club House Emerald Hall',
      description: 'Discussion on annual community service gala',
      minutesOfMeeting: '<p>Meeting commenced with invocation.</p><script>evil()</script>',
      guests: [{ name: 'John Doe', designation: 'Visiting Rotarian', organization: 'District 3190', invitedBy: 'Arvind' }],
      specialGuests: [{ name: 'Mayor of City', designation: 'Mayor', organization: 'City Council', invitedBy: 'President' }],
      sponsors: [{ name: 'Rtn. Rajesh', logoUrl: '', description: 'Fellowship Sponsor' }],
      photos: [`https://res.cloudinary.com/${cloudName}/image/upload/v1/m1.jpg`],
      documents: [`https://res.cloudinary.com/${cloudName}/image/upload/v1/agenda.pdf`],
      isApprovedForWebsite: false
    });

    it('Club Admin creates a meeting; rich-text minutes are sanitized', async () => {
      const res = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Weekly Fellowship Meeting #15');
      expect(res.body.data.minutesOfMeeting).toContain('<p>Meeting commenced with invocation.</p>');
      expect(res.body.data.minutesOfMeeting).not.toContain('<script');
      expect(res.body.data.attendanceCounts.total).toBe(0);
    });

    it('submits attendance checklist atomically ({ attendance: [...] }): validates members and updates counts', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      // Submit attendance checklist wrapped in { attendance: [...] }
      const attRes = await request(app)
        .post(`/api/v1/meetings/${meetingId}/attendance`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          attendance: [
            { memberId: activeMember1._id.toString(), status: 'Present', notes: 'Arrived on time' },
            { memberId: activeMember2._id.toString(), status: 'Excused', notes: 'Prior work travel' }
          ]
        });

      expect(attRes.status).toBe(200);
      expect(attRes.body.data.attendanceCounts.total).toBe(2);
      expect(attRes.body.data.attendanceCounts.present).toBe(1);
      expect(attRes.body.data.attendanceCounts.excused).toBe(1);
      expect(attRes.body.data.attendanceCounts.absent).toBe(0);

      // Subsequent GET /meetings/:id includes attendance counts
      const getRes = await request(app)
        .get(`/api/v1/meetings/${meetingId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.attendanceCounts.present).toBe(1);
      expect(getRes.body.data.attendanceCounts.excused).toBe(1);
    });

    it('rejects duplicate member IDs in attendance checklist with 422 DUPLICATE_ATTENDANCE_MEMBER', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const res = await request(app)
        .post(`/api/v1/meetings/${meetingId}/attendance`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          attendance: [
            { memberId: activeMember1._id.toString(), status: 'Present' },
            { memberId: activeMember1._id.toString(), status: 'Absent' }
          ]
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('DUPLICATE_ATTENDANCE_MEMBER');
    });

    it('rejects attendance submission containing a deactivated member with 422 MEMBER_DEACTIVATED', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const res = await request(app)
        .post(`/api/v1/meetings/${meetingId}/attendance`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          attendance: [
            { memberId: activeMember1._id.toString(), status: 'Present' },
            { memberId: deactivatedMember._id.toString(), status: 'Present' }
          ]
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('MEMBER_DEACTIVATED');
    });

    it('rejects attendance submission containing an unknown member ID with 422 MEMBER_NOT_FOUND', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const res = await request(app)
        .post(`/api/v1/meetings/${meetingId}/attendance`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          attendance: [
            { memberId: '6739f82d1a2b3c4d5e6f7c99', status: 'Present' }
          ]
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
    });

    it('rejects empty attendance array with 400 Bad Request', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const res = await request(app)
        .post(`/api/v1/meetings/${meetingId}/attendance`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ attendance: [] });

      expect(res.status).toBe(400);
    });

    it('TipTap HTML sanitization runs on PUT update for meeting minutesOfMeeting', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const updateRes = await request(app)
        .put(`/api/v1/meetings/${meetingId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          minutesOfMeeting: '<p>Updated minutes</p><script>alert("hack")</script><iframe src="https://evil.com"></iframe>'
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.minutesOfMeeting).toContain('<p>Updated minutes</p>');
      expect(updateRes.body.data.minutesOfMeeting).not.toContain('<script');
      expect(updateRes.body.data.minutesOfMeeting).not.toContain('<iframe');
    });

    it('rejects meeting with endTime before startTime', async () => {
      const res = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          ...validMeetingPayload(),
          startTime: '20:00',
          endTime: '19:00'
        });

      expect(res.status).toBe(400);
    });

    it('soft deletes meeting: excludes from lists and details, but retains document', async () => {
      const mRes = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(validMeetingPayload());
      const meetingId = mRes.body.data._id;

      const delRes = await request(app)
        .delete(`/api/v1/meetings/${meetingId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(delRes.status).toBe(200);

      const listRes = await request(app)
        .get('/api/v1/meetings')
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(listRes.body.data).toHaveLength(0);

      const getRes = await request(app)
        .get(`/api/v1/meetings/${meetingId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`);
      expect(getRes.status).toBe(404);

      const rawMeeting = await Meeting.findById(meetingId);
      expect(rawMeeting.isDeleted).toBe(true);
    });
  });

  describe('6. Member Attendance Summary Aggregation', () => {
    it('aggregates member attendance metrics (meetingsCounted, present, excused, absent, percentage) across meetings', async () => {
      // Meeting 1: Member 1 is Present
      await Meeting.create({
        title: 'Meeting 1',
        meetingDate: new Date('2026-10-01'),
        startTime: '19:00',
        venue: 'Hall A',
        attendance: [
          { memberId: activeMember1._id, status: 'Present' },
          { memberId: activeMember2._id, status: 'Absent' }
        ],
        isDeleted: false
      });

      // Meeting 2: Member 1 is Present
      await Meeting.create({
        title: 'Meeting 2',
        meetingDate: new Date('2026-10-08'),
        startTime: '19:00',
        venue: 'Hall A',
        attendance: [
          { memberId: activeMember1._id, status: 'Present' },
          { memberId: activeMember2._id, status: 'Present' }
        ],
        isDeleted: false
      });

      // Meeting 3: Member 1 is Excused
      await Meeting.create({
        title: 'Meeting 3',
        meetingDate: new Date('2026-10-15'),
        startTime: '19:00',
        venue: 'Hall A',
        attendance: [
          { memberId: activeMember1._id, status: 'Excused' },
          { memberId: activeMember2._id, status: 'Present' }
        ],
        isDeleted: false
      });

      // Meeting 4: Member 1 is Absent
      await Meeting.create({
        title: 'Meeting 4',
        meetingDate: new Date('2026-10-22'),
        startTime: '19:00',
        venue: 'Hall A',
        attendance: [
          { memberId: activeMember1._id, status: 'Absent' }
        ],
        isDeleted: false
      });

      // Soft deleted meeting (should be ignored by aggregation)
      await Meeting.create({
        title: 'Deleted Meeting',
        meetingDate: new Date('2026-10-29'),
        startTime: '19:00',
        venue: 'Hall A',
        attendance: [
          { memberId: activeMember1._id, status: 'Present' }
        ],
        isDeleted: true
      });

      const res = await request(app)
        .get(`/api/v1/members/${activeMember1._id}/attendance-summary`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.meetingsCounted).toBe(4);
      expect(res.body.data.present).toBe(2);
      expect(res.body.data.excused).toBe(1);
      expect(res.body.data.absent).toBe(1);
      expect(res.body.data.percentage).toBe(50.0);
    });

    it('returns historical attendance summary for a deactivated member', async () => {
      // Past meeting with deactivated member
      await Meeting.create({
        title: 'Charter Day Meeting',
        meetingDate: new Date('2025-05-10'),
        startTime: '19:00',
        venue: 'Grand Ball Room',
        attendance: [
          { memberId: deactivatedMember._id, status: 'Present' }
        ],
        isDeleted: false
      });

      const res = await request(app)
        .get(`/api/v1/members/${deactivatedMember._id}/attendance-summary`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.meetingsCounted).toBe(1);
      expect(res.body.data.present).toBe(1);
      expect(res.body.data.percentage).toBe(100.0);
    });
  });

  describe('7. RBAC Matrix Across All Endpoints', () => {
    let testProjectId;
    let testMeetingId;

    beforeEach(async () => {
      const proj = await Project.create({
        title: 'RBAC Test Project',
        description: 'Test',
        chairmanId: activeMember1._id,
        startDate: new Date('2026-12-01'),
        endDate: new Date('2026-12-02'),
        venue: 'Ground',
        isApprovedForWebsite: false,
        isDeleted: false
      });
      testProjectId = proj._id;

      const meeting = await Meeting.create({
        title: 'RBAC Test Meeting',
        meetingDate: new Date('2026-12-01'),
        startTime: '19:00',
        venue: 'Hall',
        isApprovedForWebsite: false,
        isDeleted: false
      });
      testMeetingId = meeting._id;
    });

    it('Accounts Manager cannot create, update, or delete projects or meetings (403 FORBIDDEN)', async () => {
      const pCreate = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ title: 'Unauthorized' });
      expect(pCreate.status).toBe(403);

      const pUpdate = await request(app)
        .put(`/api/v1/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ venue: 'Unauthorized' });
      expect(pUpdate.status).toBe(403);

      const pDelete = await request(app)
        .delete(`/api/v1/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(pDelete.status).toBe(403);

      const mCreate = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ title: 'Unauthorized' });
      expect(mCreate.status).toBe(403);

      const mUpdate = await request(app)
        .put(`/api/v1/meetings/${testMeetingId}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ venue: 'Unauthorized' });
      expect(mUpdate.status).toBe(403);

      const mDelete = await request(app)
        .delete(`/api/v1/meetings/${testMeetingId}`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(mDelete.status).toBe(403);
    });

    it('Project Manager cannot create, update, or delete meetings or submit attendance (403 FORBIDDEN)', async () => {
      const mCreate = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ title: 'Unauthorized' });
      expect(mCreate.status).toBe(403);

      const mUpdate = await request(app)
        .put(`/api/v1/meetings/${testMeetingId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ venue: 'Unauthorized' });
      expect(mUpdate.status).toBe(403);

      const mDelete = await request(app)
        .delete(`/api/v1/meetings/${testMeetingId}`)
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(mDelete.status).toBe(403);

      const mAtt = await request(app)
        .post(`/api/v1/meetings/${testMeetingId}/attendance`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ attendance: [{ memberId: activeMember1._id.toString(), status: 'Present' }] });
      expect(mAtt.status).toBe(403);
    });

    it('Content Manager cannot create, update, or delete projects or meetings (403 FORBIDDEN)', async () => {
      const pCreate = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ title: 'Unauthorized' });
      expect(pCreate.status).toBe(403);

      const mCreate = await request(app)
        .post('/api/v1/meetings')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ title: 'Unauthorized' });
      expect(mCreate.status).toBe(403);
    });
  });

  describe('10. Projects: Dynamic Status Filtering Consistency', () => {
    it('filters by actual date boundaries rather than stale stored status (Ongoing project not listed under Upcoming)', async () => {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const todayStr = formatter.format(now);
      const inTwoDays = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
      const inTwoDaysStr = formatter.format(inTwoDays);

      // Simulate a project saved earlier with stale status: 'Upcoming' whose startDate is today
      const proj = await Project.create({
        title: 'Free Eye Camp Stale Status',
        description: 'Ongoing eye camp',
        chairmanId: activeMember1._id,
        startDate: new Date(todayStr),
        endDate: new Date(inTwoDaysStr),
        venue: 'Trichy',
        status: 'Upcoming',
        isApprovedForWebsite: true,
        isDeleted: false
      });

      const upcomingRes = await request(app)
        .get('/api/v1/public/projects?status=Upcoming');
      expect(upcomingRes.status).toBe(200);
      const upcomingIds = upcomingRes.body.data.map((p) => p._id);
      expect(upcomingIds).not.toContain(proj._id.toString());

      const ongoingRes = await request(app)
        .get('/api/v1/public/projects?status=Ongoing');
      expect(ongoingRes.status).toBe(200);
      const found = ongoingRes.body.data.find((p) => p._id === proj._id.toString());
      expect(found).toBeDefined();
      expect(found.status).toBe('Ongoing');
    });
  });
});
