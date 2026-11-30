import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectTestDb, disconnectTestDb, clearTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  ClubSettings,
  Payment
} from '../src/models/index.js';
import { invalidateRoleCache } from '../src/dal/services/roleService.js';
import { invalidateClubCache } from '../src/dal/services/clubService.js';

describe('Task 4: Club Settings & Member Management API', () => {
  let superAdminToken = '';
  let clubAdminToken = '';
  let accountsManagerToken = '';
  let projectManagerToken = '';
  let contentManagerToken = '';
  let superAdminUserId = '';

  beforeAll(async () => {
    await connectTestDb();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    invalidateRoleCache();
    invalidateClubCache();

    await seedDatabase();

    // Find seeded roles
    const superAdminRole = await Role.findOne({ name: 'Super Admin' });
    const clubAdminRole = await Role.findOne({ name: 'Club Admin' });
    const accountsRole = await Role.findOne({ name: 'Accounts Manager' });
    const projectRole = await Role.findOne({ name: 'Project Manager' });
    const contentRole = await Role.findOne({ name: 'Content Manager' });

    // Ensure initial admin mustChangePassword = false for testing
    const adminUser = await User.findOne({ email: 'admin@ourclub.org' });
    adminUser.mustChangePassword = false;
    await adminUser.save();
    superAdminUserId = adminUser._id.toString();

    // Login Super Admin
    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@ourclub.org',
        password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!'
      });
    superAdminToken = saLogin.body.data.accessToken;

    // Helper to create and login a staff user with role
    const createStaffUser = async (email, roleId) => {
      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email,
          password: 'Password123!',
          roleId: roleId.toString()
        });

      const user = await User.findById(res.body.data._id);
      user.mustChangePassword = false;
      await user.save();

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });

      return loginRes.body.data.accessToken;
    };

    clubAdminToken = await createStaffUser('club_admin@ourclub.org', clubAdminRole._id);
    accountsManagerToken = await createStaffUser('accounts_mgr@ourclub.org', accountsRole._id);
    projectManagerToken = await createStaffUser('project_mgr@ourclub.org', projectRole._id);
    contentManagerToken = await createStaffUser('content_mgr@ourclub.org', contentRole._id);
  });

  describe('1. Club Settings Endpoints (/api/v1/settings & /public/settings)', () => {
    it('GET /api/v1/settings returns full settings via getClub() for users with settings:read', async () => {
      const res = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('clubName', 'CHANGE ME CLUB NAME');
      expect(res.body.data).toHaveProperty('fiscalYearStartMonth', 1);
      expect(res.body.data).toHaveProperty('bankDetails');
    });

    it('PUT /api/v1/settings allows update for settings:update (Super Admin) and invalidates cache', async () => {
      const updatePayload = {
        clubName: 'Rotary Club of Greater Heritage',
        contactPerson: 'Secretary Rtn. Sharma',
        officeInfo: 'Mon-Fri 09:00 - 17:00',
        charterNumber: 'CHARTER-1985-BLR',
        bankDetails: {
          accountName: 'Rotary Club of Greater Heritage Main',
          accountNumber: '123456789012',
          bankName: 'State Bank of India',
          ifscCode: 'SBIN0001234',
          branch: 'MG Road Bangalore'
        }
      };

      const putRes = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(updatePayload);

      expect(putRes.status).toBe(200);
      expect(putRes.body.data.clubName).toBe('Rotary Club of Greater Heritage');
      expect(putRes.body.data.charterNumber).toBe('CHARTER-1985-BLR');
      expect(putRes.body.data.bankDetails.accountNumber).toBe('123456789012');
      expect(String(putRes.body.data.updatedBy)).toBe(superAdminUserId);

      // Subsequent immediate GET returns updated value from cache/db
      const getRes = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.clubName).toBe('Rotary Club of Greater Heritage');
      expect(getRes.body.data.bankDetails.bankName).toBe('State Bank of India');
    });

    it('PUT /api/v1/settings returns 403 FORBIDDEN for roles lacking settings:update (e.g. Club Admin)', async () => {
      const res = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ clubName: 'Unauthorized Name Change' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects fiscalYearStartMonth change with 422 FISCAL_YEAR_LOCKED once any payment exists', async () => {
      // Create a dummy payment to lock the fiscal year
      await Payment.create({
        subscriptionId: new mongoose.Types.ObjectId(),
        memberId: new mongoose.Types.ObjectId(),
        receiptNumber: 'REC-2026-00001',
        amount: 500000,
        receivedBy: new mongoose.Types.ObjectId()
      });

      // Attempting to change fiscalYearStartMonth from 1 to 4 must be rejected
      const res = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ fiscalYearStartMonth: 4 });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('FISCAL_YEAR_LOCKED');

      // But updating other non-fiscal fields remains permitted
      const permittedRes = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ contactPerson: 'New Contact Officer' });

      expect(permittedRes.status).toBe(200);
      expect(permittedRes.body.data.contactPerson).toBe('New Contact Officer');
    });

    it('GET /public/settings returns ONLY PRD whitelist (never bank details, charter number, or updatedBy)', async () => {
      // Add bank details and charter number
      await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          charterNumber: 'PRIVATE-CHARTER-999',
          bankDetails: {
            accountName: 'Secret Trust Account',
            accountNumber: '999988887777',
            bankName: 'Swiss Bank',
            ifscCode: 'SWIS0001234'
          }
        });

      const res = await request(app).get('/api/v1/public/settings');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data = res.body.data;

      // Whitelisted fields present
      expect(data).toHaveProperty('clubName');
      expect(data).toHaveProperty('motto', 'Service Above Self • We Serve');
      expect(data).toHaveProperty('email');
      expect(data).toHaveProperty('phone');
      expect(data).toHaveProperty('address');

      // Private internal fields strictly absent
      expect(data).not.toHaveProperty('bankDetails');
      expect(data).not.toHaveProperty('charterNumber');
      expect(data).not.toHaveProperty('updatedBy');
      expect(data).not.toHaveProperty('fiscalYearStartMonth');
      expect(JSON.stringify(data)).not.toContain('999988887777');
      expect(JSON.stringify(data)).not.toContain('PRIVATE-CHARTER');
    });

    it('GET /api/v1/public/settings matches /public/settings whitelist and excludes sensitive fields', async () => {
      const res = await request(app).get('/api/v1/public/settings');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data = res.body.data;

      expect(data).toHaveProperty('clubName');
      expect(data).toHaveProperty('motto', 'Service Above Self • We Serve');
      expect(data).toHaveProperty('email');
      expect(data).not.toHaveProperty('bankDetails');
      expect(data).not.toHaveProperty('charterNumber');
      expect(data).not.toHaveProperty('updatedBy');
      expect(data).not.toHaveProperty('fiscalYearStartMonth');
    });

    it('PUT /api/v1/settings updates club profile using canonical flat fields', async () => {
      const payload = {
        clubName: 'Rotary Club of Bangalore Central',
        email: 'central@bangalorerotary.org',
        phone: '+91 80 2345 6789',
        address: '45 MG Road, Bangalore',
        contactPerson: 'President John Doe'
      };

      const res = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.data.clubName).toBe('Rotary Club of Bangalore Central');
      expect(res.body.data.email).toBe('central@bangalorerotary.org');
      expect(res.body.data.phone).toBe('+91 80 2345 6789');
      expect(res.body.data.address).toBe('45 MG Road, Bangalore');
      expect(res.body.data.contactPerson).toBe('President John Doe');
    });
  });

  describe('2. Member Management & RBAC Permissions (/api/v1/members)', () => {
    it('Club Admin can create new member (members:manage) with all PRD fields', async () => {
      const memberData = {
        firstName: 'Ananya',
        lastName: 'Deshmukh',
        title: 'Vice President',
        phone: '+91 98450 11223',
        email: 'ananya@heritage.org',
        businessName: 'Deshmukh Enterprises',
        businessClassification: 'Civil Engineering',
        familyDetails: 'Spouse: Vikram, 2 Children',
        customFields: [{ key: 'blood_group', label: 'Blood Group', value: 'B+' }],
        isApprovedForWebsite: true
      };

      const res = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send(memberData);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('_id');
      expect(res.body.data.firstName).toBe('Ananya');
      expect(res.body.data.status).toBe('Active');
      expect(res.body.data.customFields).toHaveLength(1);
      expect(res.body.data.isApprovedForWebsite).toBe(true);
      expect(res.body.data.consentRecordedAt).toBeDefined();
    });

    it('Accounts Manager, Content Manager, and Project Manager have read-only access (403 on POST)', async () => {
      const payload = {
        firstName: 'Test',
        lastName: 'ReadOnly',
        phone: '+91 99999 88888'
      };

      // Accounts Manager: 403 on create
      const acctRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send(payload);
      expect(acctRes.status).toBe(403);

      // Project Manager: 403 on create
      const pmRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send(payload);
      expect(pmRes.status).toBe(403);

      // Content Manager: 403 on create
      const cmRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send(payload);
      expect(cmRes.status).toBe(403);

      // But all 3 can read members list (200 OK)
      const acctRead = await request(app).get('/api/v1/members').set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(acctRead.status).toBe(200);

      const pmRead = await request(app).get('/api/v1/members').set('Authorization', `Bearer ${projectManagerToken}`);
      expect(pmRead.status).toBe(200);

      const cmRead = await request(app).get('/api/v1/members').set('Authorization', `Bearer ${contentManagerToken}`);
      expect(cmRead.status).toBe(200);
    });

    it('rejects duplicate member email with 409 CONFLICT; permits multiple members with no email', async () => {
      // 1. Create first member with email
      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Rahul',
          lastName: 'Mehta',
          phone: '+91 98888 11111',
          email: 'rahul.mehta@club.org'
        });

      // 2. Duplicate email attempt must return 409 CONFLICT
      const dupRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Another',
          lastName: 'Rahul',
          phone: '+91 98888 22222',
          email: 'rahul.mehta@club.org'
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('CONFLICT');

      // 3. Two members without an email (offline members) are both permitted
      const member1 = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Elderly',
          lastName: 'MemberOne',
          phone: '+91 97777 11111',
          email: null
        });
      expect(member1.status).toBe(201);

      const member2 = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Elderly',
          lastName: 'MemberTwo',
          phone: '+91 97777 22222',
          email: null
        });
      expect(member2.status).toBe(201);
    });

    it('supports search, filters, pagination, and escapes regex characters safely', async () => {
      // Seed 3 members with distinctive characteristics
      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Suresh',
          lastName: 'Kumar',
          title: 'President [2026-27]',
          businessClassification: 'Information Technology',
          phone: '+91 90001 00001',
          membershipType: 'Honorary',
          status: 'Active'
        });

      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Deepa',
          lastName: 'Nair',
          title: 'Treasurer',
          businessClassification: 'Chartered Accountant (CPA)',
          phone: '+91 90002 00002',
          membershipType: 'Regular',
          status: 'Active'
        });

      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Mohan',
          lastName: 'Babu',
          title: 'Past Director',
          businessClassification: 'Civil Construction',
          phone: '+91 90003 00003',
          membershipType: 'Regular',
          status: 'Inactive'
        });

      // 1. Search with regex special characters: "[2026-27]"
      const regexSearchRes = await request(app)
        .get('/api/v1/members?search=' + encodeURIComponent('[2026-27]'))
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(regexSearchRes.status).toBe(200);
      expect(regexSearchRes.body.data).toHaveLength(1);
      expect(regexSearchRes.body.data[0].firstName).toBe('Suresh');

      // 2. Search with "(" and ")" special characters: "(CPA)"
      const parenSearchRes = await request(app)
        .get('/api/v1/members?search=' + encodeURIComponent('(CPA)'))
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(parenSearchRes.status).toBe(200);
      expect(parenSearchRes.body.data).toHaveLength(1);
      expect(parenSearchRes.body.data[0].lastName).toBe('Nair');

      // 3. Filter by status=Active
      const activeRes = await request(app)
        .get('/api/v1/members?status=Active')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(activeRes.status).toBe(200);
      expect(activeRes.body.data.every((m) => m.status === 'Active')).toBe(true);

      // 4. Default sorting by lastName ascending
      const allRes = await request(app)
        .get('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      const lastNames = allRes.body.data.map((m) => m.lastName);
      expect(lastNames).toEqual(['Babu', 'Kumar', 'Nair']);

      // 5. Pagination
      const pageRes = await request(app)
        .get('/api/v1/members?page=1&limit=2')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(pageRes.status).toBe(200);
      expect(pageRes.body.data).toHaveLength(2);
      expect(pageRes.body.meta.totalPages).toBe(2);
      expect(pageRes.body.meta.total).toBe(3);
    });

    it('soft deactivation sets status = Deactivated with audit fields; blocks second deactivation (422)', async () => {
      const createRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Venkatesh',
          lastName: 'Prasad',
          phone: '+91 91234 56789'
        });

      const memberId = createRes.body.data._id;

      // Execute soft deactivation via DELETE /api/v1/members/:id
      const deactRes = await request(app)
        .delete(`/api/v1/members/${memberId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Relocated to international chapter' });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.status).toBe('Deactivated');
      expect(deactRes.body.data.deactivationReason).toBe('Relocated to international chapter');
      expect(deactRes.body.data.deactivatedAt).toBeDefined();
      expect(deactRes.body.data.deactivatedBy).toBeDefined();

      // Assert document remains in the database (never removed)
      const foundInDb = await Member.findById(memberId);
      expect(foundInDb).not.toBeNull();
      expect(foundInDb.status).toBe('Deactivated');

      // Attempting to deactivate a second time returns 422
      const secondDeactRes = await request(app)
        .delete(`/api/v1/members/${memberId}`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Trying again' });

      expect(secondDeactRes.status).toBe(422);
      expect(secondDeactRes.body.error.code).toBe('MEMBER_ALREADY_DEACTIVATED');

      // Excluded when querying active members
      const activeList = await request(app)
        .get('/api/v1/members?status=Active')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      const activeIds = activeList.body.data.map((m) => m._id);
      expect(activeIds).not.toContain(memberId);
    });

    it('GET /api/v1/members/export generates CSV with CSV injection protection', async () => {
      // Create a member with potentially malicious spreadsheet formula prefixes (=, +, -, @)
      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: '=cmd|’ /C calc’!A0',
          lastName: '+12345Formula',
          title: '@SUM(A1:A10)',
          businessName: '-MaliciousPrefix',
          phone: '+91 98888 77777',
          email: 'inject@test.org'
        });

      const exportRes = await request(app)
        .get('/api/v1/members/export')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(exportRes.status).toBe(200);
      expect(exportRes.headers['content-type']).toContain('text/csv');
      expect(exportRes.headers['content-disposition']).toContain('attachment; filename="members.csv"');

      const csvText = exportRes.text;

      // Verify that malicious triggers are safely prefixed with a single quote '
      expect(csvText).toContain("'=cmd|’ /C calc’!A0");
      expect(csvText).toContain("'+12345Formula");
      expect(csvText).toContain("'@SUM(A1:A10)");
      expect(csvText).toContain("'-MaliciousPrefix");
    });

    it('soft deactivation requires canonical deactivationReason and rejects missing reason', async () => {
      const createRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Canonical',
          lastName: 'TestMember',
          phone: '+91 91111 22222'
        });

      const memberId = createRes.body.data._id;

      // Soft deactivate missing deactivationReason -> 400
      const failRes = await request(app)
        .post(`/api/v1/members/${memberId}/deactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({});

      expect(failRes.status).toBe(400);

      // Soft deactivate using canonical deactivationReason -> 200
      const deactRes = await request(app)
        .post(`/api/v1/members/${memberId}/deactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Testing canonical reason field' });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.status).toBe('Deactivated');
      expect(deactRes.body.data.deactivationReason).toBe('Testing canonical reason field');
    });

    it('POST /api/v1/members/:id/reactivate reactivates deactivated member and preserves deactivation history', async () => {
      // 1. Create active member
      const createRes = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Sunil',
          lastName: 'Gavaskar',
          phone: '+91 98888 11111'
        });

      const memberId = createRes.body.data._id;

      // 2. Calling reactivate on an already active member fails with 422 MEMBER_NOT_DEACTIVATED
      const prematureReactivate = await request(app)
        .post(`/api/v1/members/${memberId}/reactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(prematureReactivate.status).toBe(422);
      expect(prematureReactivate.body.error.code).toBe('MEMBER_NOT_DEACTIVATED');

      // 3. Deactivate the member
      const deactRes = await request(app)
        .post(`/api/v1/members/${memberId}/deactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Temporarily sabbatical abroad' });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.status).toBe('Deactivated');
      const deactTimestamp = deactRes.body.data.deactivatedAt;

      // 4. Unauthorized role (Accounts Manager, Project Manager, Content Manager) gets 403
      const unauthRes = await request(app)
        .post(`/api/v1/members/${memberId}/reactivate`)
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(unauthRes.status).toBe(403);
      expect(unauthRes.body.error.code).toBe('FORBIDDEN');

      // 5. Authorized reactivation by Club Admin (members:manage)
      const reactivateRes = await request(app)
        .post(`/api/v1/members/${memberId}/reactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(reactivateRes.status).toBe(200);
      expect(reactivateRes.body.data.status).toBe('Active');
      expect(reactivateRes.body.data.reactivatedBy).toBeDefined();
      expect(reactivateRes.body.data.reactivatedAt).toBeDefined();

      // Assert past deactivation history is strictly preserved
      expect(reactivateRes.body.data.deactivationReason).toBe('Temporarily sabbatical abroad');
      expect(reactivateRes.body.data.deactivatedAt).toBe(deactTimestamp);

      // Verify in DB directly
      const dbMember = await Member.findById(memberId);
      expect(dbMember.status).toBe('Active');
      expect(dbMember.deactivationReason).toBe('Temporarily sabbatical abroad');
      expect(dbMember.reactivatedAt).toBeDefined();
      expect(dbMember.reactivatedBy).toBeDefined();

      // 6. Calling reactivate again on the now-active member returns 422 MEMBER_NOT_DEACTIVATED
      const secondReactivate = await request(app)
        .post(`/api/v1/members/${memberId}/reactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(secondReactivate.status).toBe(422);
      expect(secondReactivate.body.error.code).toBe('MEMBER_NOT_DEACTIVATED');
    });

    it('Accounts Manager, Project Manager and Content Manager cannot export members (403)', async () => {
      // 1. Accounts Manager
      const accRes = await request(app)
        .get('/api/v1/members/export')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(accRes.status).toBe(403);
      expect(accRes.body.error.code).toBe('FORBIDDEN');

      // 2. Project Manager
      const projRes = await request(app)
        .get('/api/v1/members/export')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(projRes.status).toBe(403);
      expect(projRes.body.error.code).toBe('FORBIDDEN');

      // 3. Content Manager
      const contentRes = await request(app)
        .get('/api/v1/members/export')
        .set('Authorization', `Bearer ${contentManagerToken}`);
      expect(contentRes.status).toBe(403);
      expect(contentRes.body.error.code).toBe('FORBIDDEN');
    });

    it('GET /api/v1/members/export strictly excludes PRD private/internal fields (familyDetails, deactivationReason, audit fields)', async () => {
      // Create a member with private familyDetails
      await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Private',
          lastName: 'ConfidentialPerson',
          phone: '+91 97777 66666',
          familyDetails: 'Spouse: Priya, Children: Rohan and Maya',
          address: 'Villa 101, Secret Gated Community'
        });

      // Deactivate another member with sensitive deactivationReason
      const deactMember = await request(app)
        .post('/api/v1/members')
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          firstName: 'Expelled',
          lastName: 'FormerMember',
          phone: '+91 95555 44444'
        });

      await request(app)
        .post(`/api/v1/members/${deactMember.body.data._id}/deactivate`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({ deactivationReason: 'Secret Internal Inquiry Case 987' });

      // Export CSV
      const exportRes = await request(app)
        .get('/api/v1/members/export')
        .set('Authorization', `Bearer ${clubAdminToken}`);

      expect(exportRes.status).toBe(200);
      const csvText = exportRes.text;

      // Verify names and public data are present
      expect(csvText).toContain('ConfidentialPerson');
      expect(csvText).toContain('FormerMember');

      // Verify private familyDetails, deactivation reason, and audit fields are strictly absent
      expect(csvText).not.toContain('Spouse: Priya');
      expect(csvText).not.toContain('Rohan and Maya');
      expect(csvText).not.toContain('Secret Internal Inquiry Case 987');
      expect(csvText).not.toContain('deactivationReason');
      expect(csvText).not.toContain('deactivatedBy');
      expect(csvText).not.toContain('reactivatedBy');
      expect(csvText).not.toContain('password');
    });
  });
});
