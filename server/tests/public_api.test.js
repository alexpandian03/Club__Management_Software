import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Member,
  Project,
  Meeting,
  NewsArticle,
  DynamicPage,
  Enquiry,
  ClubSettings
} from '../src/models/index.js';
import { clearPublicCache, publicCache } from '../src/utils/publicCache.js';

describe('Task 9: Public API (Unauthenticated, Approved Content Only)', () => {
  let superAdminToken;
  let superAdminUser;

  // Sensitive unique markers for leak tests
  const MARKER_PHONE = '+91 99999 88888';
  const MARKER_EMAIL = 'confidential.leaked@example.com';
  const MARKER_DOB = '1985-05-15';
  const MARKER_ANNIVERSARY = '2010-10-10';
  const MARKER_ADDRESS = '123 Highly Confidential Street, Suite 400';
  const MARKER_FAMILY = 'Spouse: Jane Doe, Children: Alice and Bob';
  const MARKER_PAN = 'ABCDE1234F';
  const MARKER_BUDGET_INCOME = 88889999;
  const MARKER_BUDGET_EXPENSE = 77776666;
  const MARKER_REMARK = 'INTERNAL_CONFIDENTIAL_PROJECT_REMARK_DO_NOT_LEAK';
  const MARKER_DOC = 'https://res.cloudinary.com/mock_cloud/raw/upload/v1/internal_confidential_contract.pdf';
  const MARKER_MINUTES = 'CONFIDENTIAL_BOARD_MEETING_MINUTES_CONTENT';
  const MARKER_ATT_NOTE = 'CONFIDENTIAL_MEMBER_ATTENDANCE_INTERNAL_NOTE';
  const MARKER_CHARTER = 'CHARTER-99999-SECRET';
  const MARKER_BANK_ACC = '9876543210123456';
  const MARKER_IFSC = 'HDFC0009999';

  let activeApprovedMember;
  let activeUnapprovedMember;
  let deactivatedMember;
  let approvedProject;
  let unapprovedProject;
  let deletedProject;
  let approvedMeeting;
  let publishedNews;
  let draftNews;
  let publishedPage;
  let draftPage;

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();

    // Authenticate Super Admin for admin mutation tests
    const sa = await User.findOne({ email: 'admin@ourclub.org' });
    sa.mustChangePassword = false;
    await sa.save();
    superAdminUser = sa;

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ourclub.org', password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!' });
    superAdminToken = saLogin.body.data.accessToken;

    // 1. Seed ClubSettings with sensitive bank details and charter number
    await ClubSettings.findOneAndUpdate(
      {},
      {
        $set: {
          clubName: 'Rotary Club of Metropolis',
          charterNumber: MARKER_CHARTER,
          bankDetails: {
            accountName: 'Club Main Account',
            accountNumber: MARKER_BANK_ACC,
            bankName: 'HDFC Bank',
            ifscCode: MARKER_IFSC,
            branch: 'Central Metro'
          }
        }
      }
    );

    // 2. Seed Members
    activeApprovedMember = await Member.create({
      firstName: 'Robert',
      lastName: 'Langdon',
      title: 'Prof.',
      clubRole: 'Past President',
      phone: MARKER_PHONE,
      email: MARKER_EMAIL,
      dateOfBirth: new Date(MARKER_DOB),
      weddingAnniversary: new Date(MARKER_ANNIVERSARY),
      address: MARKER_ADDRESS,
      familyDetails: MARKER_FAMILY,
      businessName: 'Harvard Symbolology Consulting',
      businessClassification: 'Education & Research',
      profilePhotoUrl: 'https://res.cloudinary.com/mock_cloud/image/upload/v1/club_mgmt_dev/members/robert.png',
      status: 'Active',
      isApprovedForWebsite: true,
      customFields: [{ key: 'pan_number', label: 'PAN Card', value: MARKER_PAN }]
    });

    activeUnapprovedMember = await Member.create({
      firstName: 'Sophie',
      lastName: 'Neveu',
      title: 'Rotarian',
      phone: '+91 98888 77777',
      email: 'sophie@example.com',
      status: 'Active',
      isApprovedForWebsite: false
    });

    deactivatedMember = await Member.create({
      firstName: 'Silas',
      lastName: 'Monk',
      title: 'Honorary',
      phone: '+91 97777 66666',
      email: 'silas@example.com',
      status: 'Deactivated',
      isApprovedForWebsite: true
    });

    // 3. Seed Projects
    approvedProject = await Project.create({
      title: 'Clean Water For All Initiative',
      category: 'Community Service',
      description: '<p>Installing 50 bio-sand filters in rural schools.</p>',
      chairmanId: activeApprovedMember._id,
      startDate: new Date('2026-06-01'),
      endDate: new Date('2026-06-30'),
      startTime: '09:00',
      endTime: '17:00',
      venue: 'Metropolis Rural Sector 4',
      status: 'Upcoming',
      beneficiaryCount: 1200,
      manHours: 45.5,
      sponsors: [{ name: 'Apex Health Corp', logoUrl: '', description: 'Health sponsor' }],
      remarks: MARKER_REMARK,
      budgetedIncome: MARKER_BUDGET_INCOME,
      budgetedExpense: MARKER_BUDGET_EXPENSE,
      photos: ['https://res.cloudinary.com/mock_cloud/image/upload/v1/club_mgmt_dev/projects/water1.jpg'],
      documents: [MARKER_DOC],
      isApprovedForWebsite: true,
      isDeleted: false,
      createdBy: superAdminUser._id
    });

    unapprovedProject = await Project.create({
      title: 'Unapproved Internal Project',
      description: '<p>Internal planning only.</p>',
      chairmanId: activeApprovedMember._id,
      startDate: new Date('2026-07-01'),
      endDate: new Date('2026-07-15'),
      venue: 'Club HQ',
      isApprovedForWebsite: false,
      isDeleted: false,
      createdBy: superAdminUser._id
    });

    deletedProject = await Project.create({
      title: 'Cancelled Project',
      description: '<p>Deleted project.</p>',
      chairmanId: activeApprovedMember._id,
      startDate: new Date('2026-08-01'),
      endDate: new Date('2026-08-10'),
      venue: 'City Center',
      isApprovedForWebsite: true,
      isDeleted: true,
      createdBy: superAdminUser._id
    });

    // 4. Seed Meetings
    approvedMeeting = await Meeting.create({
      title: 'Annual General Assembly 2026',
      meetingType: 'AGM',
      meetingDate: new Date('2026-05-20'),
      startTime: '18:30',
      endTime: '21:00',
      venue: 'Grand Palace Hotel',
      description: 'Annual gathering of all members and election of board.',
      minutesOfMeeting: `<p>${MARKER_MINUTES}</p>`,
      documents: [MARKER_DOC],
      guests: [{ name: 'Internal Guest', designation: 'Visiting Rotarian', organization: 'Club 1', invitedBy: 'Arvind' }],
      sponsors: [{ name: 'Metro Bank', logoUrl: '', description: 'Banking partner' }],
      specialGuests: [{ name: 'District Governor', designation: 'Governor', organization: 'Lions District', invitedBy: 'President' }],
      attendance: [
        {
          memberId: activeApprovedMember._id,
          status: 'Present',
          notes: MARKER_ATT_NOTE
        }
      ],
      isApprovedForWebsite: true,
      isDeleted: false,
      createdBy: superAdminUser._id
    });

    // 5. Seed News Articles
    publishedNews = await NewsArticle.create({
      title: 'Rotary Blood Drive Collects 200 Pints',
      slug: 'rotary-blood-drive-collects-200-pints',
      featuredImageUrl: 'https://res.cloudinary.com/mock_cloud/image/upload/v1/club_mgmt_dev/news/blood.jpg',
      contentHtml: '<p>Historic turnout at the community center blood drive.</p>',
      authorId: superAdminUser._id,
      category: 'Service',
      tags: ['health', 'community', 'blood-drive'],
      status: 'Published',
      publishedAt: new Date('2026-04-10'),
      createdBy: superAdminUser._id
    });

    draftNews = await NewsArticle.create({
      title: 'Secret Upcoming Announcement',
      slug: 'secret-upcoming-announcement',
      contentHtml: '<p>Draft news article content.</p>',
      authorId: superAdminUser._id,
      status: 'Draft',
      createdBy: superAdminUser._id
    });

    // 6. Seed Dynamic Pages
    publishedPage = await DynamicPage.create({
      title: 'Scholarship Foundation Guidelines',
      slug: 'scholarship-guidelines',
      contentHtml: '<p>Application criteria and scholarship endowment details.</p>',
      heroImageUrl: 'https://res.cloudinary.com/mock_cloud/image/upload/v1/club_mgmt_dev/pages/scholarship.png',
      buttons: [{ label: 'Download Application', url: 'https://example.com/apply' }],
      seo: {
        metaTitle: 'Scholarship Guidelines 2026',
        metaDescription: 'Guidelines for applying to club scholarship funds.'
      },
      status: 'Published',
      publishedAt: new Date('2026-03-01'),
      createdBy: superAdminUser._id
    });

    draftPage = await DynamicPage.create({
      title: 'Draft Internal Page',
      slug: 'draft-internal-page',
      contentHtml: '<p>Draft page content.</p>',
      status: 'Draft',
      createdBy: superAdminUser._id
    });
  });

  afterAll(async () => {
    clearPublicCache();
    await clearTestDb();
    await disconnectTestDb();
  });

  beforeEach(() => {
    clearPublicCache();
  });

  // ==========================================
  // SUITE 1: LEAK TEST (DEEP SERIALIZATION SCAN)
  // ==========================================
  describe('LEAK TEST: Deep JSON Scan of All Public Endpoints', () => {
    const sensitiveMarkers = [
      MARKER_PHONE,
      MARKER_EMAIL,
      MARKER_DOB,
      MARKER_ANNIVERSARY,
      MARKER_ADDRESS,
      MARKER_FAMILY,
      MARKER_PAN,
      String(MARKER_BUDGET_INCOME),
      String(MARKER_BUDGET_EXPENSE),
      MARKER_REMARK,
      MARKER_DOC,
      MARKER_MINUTES,
      MARKER_ATT_NOTE,
      MARKER_CHARTER,
      MARKER_BANK_ACC,
      MARKER_IFSC
    ];

    it('asserts zero sensitive markers appear anywhere in public club settings', async () => {
      const res = await request(app).get('/api/v1/public/settings');
      expect(res.status).toBe(200);
      const json = JSON.stringify(res.body);

      for (const marker of sensitiveMarkers) {
        expect(json).not.toContain(marker);
      }
      expect(res.body.data.bankDetails).toBeUndefined();
      expect(res.body.data.charterNumber).toBeUndefined();
      expect(res.body.data.fiscalYearStartMonth).toBeUndefined();
      expect(res.body.data.updatedBy).toBeUndefined();
    });

    it('asserts zero sensitive markers appear anywhere in public members list', async () => {
      const res = await request(app).get('/api/v1/public/members');
      expect(res.status).toBe(200);
      const json = JSON.stringify(res.body);

      for (const marker of sensitiveMarkers) {
        expect(json).not.toContain(marker);
      }

      // Check first member structure
      const member = res.body.data.find((m) => m.firstName === 'Robert' && m.lastName === 'Langdon');
      expect(member).toBeDefined();
      expect(member.firstName).toBe('Robert');
      expect(member.lastName).toBe('Langdon');
      expect(member.title).toBe('Prof.');
      expect(member.clubRole).toBe('Past President');
      expect(member.title).not.toBe(member.clubRole);
      expect(member.businessName).toBe('Harvard Symbolology Consulting');
      expect(member.businessClassification).toBe('Education & Research');
      expect(member.profilePhotoUrl).toBeTruthy();

      // Zero _id on public member objects
      expect(member._id).toBeUndefined();
      expect('_id' in member).toBe(false);

      // Explicitly assert private fields are completely absent
      expect(member.phone).toBeUndefined();
      expect(member.email).toBeUndefined();
      expect(member.dateOfBirth).toBeUndefined();
      expect(member.weddingAnniversary).toBeUndefined();
      expect(member.address).toBeUndefined();
      expect(member.familyDetails).toBeUndefined();
      expect(member.customFields).toBeUndefined();
      expect(member.consentRecordedAt).toBeUndefined();
      expect(member.deactivatedBy).toBeUndefined();
    });

    it('asserts zero sensitive markers appear anywhere in public projects list or detail', async () => {
      // List
      const listRes = await request(app).get('/api/v1/public/projects');
      expect(listRes.status).toBe(200);
      const listJson = JSON.stringify(listRes.body);

      for (const marker of sensitiveMarkers) {
        expect(listJson).not.toContain(marker);
      }

      // Detail
      const detailRes = await request(app).get(`/api/v1/public/projects/${approvedProject._id}`);
      expect(detailRes.status).toBe(200);
      const detailJson = JSON.stringify(detailRes.body);

      for (const marker of sensitiveMarkers) {
        expect(detailJson).not.toContain(marker);
      }

      const proj = detailRes.body.data;
      expect(proj.title).toBe('Clean Water For All Initiative');
      expect(proj.chairmanName).toBe('Robert Langdon');

      // Assert forbidden fields are strictly absent
      expect(proj.chairmanId).toBeUndefined();
      expect(proj.budgetedIncome).toBeUndefined();
      expect(proj.budgetedExpense).toBeUndefined();
      expect(proj.actualIncome).toBeUndefined();
      expect(proj.actualExpense).toBeUndefined();
      expect(proj.remarks).toBeUndefined();
      expect(proj.documents).toBeUndefined();
      expect(proj.createdBy).toBeUndefined();
      expect(proj.isApprovedForWebsite).toBeUndefined();
      expect(proj.isDeleted).toBeUndefined();
    });

    it('asserts zero sensitive markers appear anywhere in public meetings calendar', async () => {
      const res = await request(app).get('/api/v1/public/meetings');
      expect(res.status).toBe(200);
      const json = JSON.stringify(res.body);

      for (const marker of sensitiveMarkers) {
        expect(json).not.toContain(marker);
      }

      const meeting = res.body.data.find((m) => m._id === String(approvedMeeting._id));
      expect(meeting).toBeDefined();
      expect(meeting.title).toBe('Annual General Assembly 2026');
      expect(meeting.meetingType).toBe('AGM');
      expect(meeting.sponsors).toEqual([{ name: 'Metro Bank', logoUrl: '', description: 'Banking partner' }]);
      expect(meeting.specialGuests).toEqual([
        { name: 'District Governor', designation: 'Governor', organization: 'Lions District', invitedBy: 'President' }
      ]);

      // Assert forbidden fields are strictly absent
      expect(meeting.guests).toBeUndefined();
      expect(meeting.minutesOfMeeting).toBeUndefined();
      expect(meeting.attendance).toBeUndefined();
      expect(meeting.attendanceCounts).toBeUndefined();
      expect(meeting.documents).toBeUndefined();
      expect(meeting.createdBy).toBeUndefined();
      expect(meeting.isApprovedForWebsite).toBeUndefined();
      expect(meeting.isDeleted).toBeUndefined();
    });

    it('asserts zero draft or internal fields appear in public news and dynamic pages', async () => {
      // News List
      const newsListRes = await request(app).get('/api/v1/public/news');
      expect(newsListRes.status).toBe(200);
      const newsListJson = JSON.stringify(newsListRes.body);
      expect(newsListJson).not.toContain('Secret Upcoming Announcement');

      // News Detail
      const newsDetailRes = await request(app).get(`/api/v1/public/news/${publishedNews.slug}`);
      expect(newsDetailRes.status).toBe(200);
      expect(newsDetailRes.body.data.createdBy).toBeUndefined();
      expect(newsDetailRes.body.data.updatedBy).toBeUndefined();
      expect(newsDetailRes.body.data.status).toBeUndefined();

      // Page Detail
      const pageRes = await request(app).get(`/api/v1/public/pages/${publishedPage.slug}`);
      expect(pageRes.status).toBe(200);
      expect(pageRes.body.data.createdBy).toBeUndefined();
      expect(pageRes.body.data.updatedBy).toBeUndefined();
      expect(pageRes.body.data.status).toBeUndefined();
    });

    it('deep-scans settings, news, pages, and enquiry responses for forbidden values and forbidden key names', async () => {
      const FORBIDDEN_KEYS = [
        'password',
        'passwordHash',
        'token',
        'refreshToken',
        'dateOfBirth',
        'weddingAnniversary',
        'familyDetails',
        'customFields',
        'consentRecordedAt',
        'deactivatedBy',
        'deactivatedAt',
        'deactivationReason',
        'budgetedIncome',
        'budgetedExpense',
        'actualIncome',
        'actualExpense',
        'attendance',
        'minutesOfMeeting',
        'ipAddress',
        'internalNotes'
      ];

      const collectAllKeys = (obj, keys = []) => {
        if (!obj || typeof obj !== 'object') return keys;
        if (Array.isArray(obj)) {
          for (const item of obj) collectAllKeys(item, keys);
          return keys;
        }
        for (const [k, v] of Object.entries(obj)) {
          keys.push(k);
          collectAllKeys(v, keys);
        }
        return keys;
      };

      // 1. Settings
      const settingsRes = await request(app).get('/api/v1/public/settings');
      expect(settingsRes.status).toBe(200);
      const settingsStr = JSON.stringify(settingsRes.body);
      for (const marker of sensitiveMarkers) {
        expect(settingsStr).not.toContain(marker);
      }
      const settingsKeys = collectAllKeys(settingsRes.body.data);
      for (const fk of FORBIDDEN_KEYS) {
        expect(settingsKeys).not.toContain(fk);
      }

      // 2. News List & Detail
      const newsListRes = await request(app).get('/api/v1/public/news');
      expect(newsListRes.status).toBe(200);
      const newsListStr = JSON.stringify(newsListRes.body);
      for (const marker of sensitiveMarkers) {
        expect(newsListStr).not.toContain(marker);
      }
      const newsListKeys = collectAllKeys(newsListRes.body.data);
      for (const fk of FORBIDDEN_KEYS) {
        expect(newsListKeys).not.toContain(fk);
      }
      expect(newsListKeys).not.toContain('email');
      expect(newsListKeys).not.toContain('phone');
      expect(newsListKeys).not.toContain('createdBy');
      expect(newsListKeys).not.toContain('updatedBy');
      expect(newsListKeys).not.toContain('authorId');

      const newsDetailRes = await request(app).get(`/api/v1/public/news/${publishedNews.slug}`);
      expect(newsDetailRes.status).toBe(200);
      const newsDetailStr = JSON.stringify(newsDetailRes.body);
      for (const marker of sensitiveMarkers) {
        expect(newsDetailStr).not.toContain(marker);
      }
      const newsDetailKeys = collectAllKeys(newsDetailRes.body.data);
      for (const fk of FORBIDDEN_KEYS) {
        expect(newsDetailKeys).not.toContain(fk);
      }
      expect(newsDetailKeys).not.toContain('email');
      expect(newsDetailKeys).not.toContain('phone');
      expect(newsDetailKeys).not.toContain('createdBy');
      expect(newsDetailKeys).not.toContain('updatedBy');
      expect(newsDetailKeys).not.toContain('authorId');

      // 3. Dynamic Pages Detail
      const pageRes = await request(app).get(`/api/v1/public/pages/${publishedPage.slug}`);
      expect(pageRes.status).toBe(200);
      const pageStr = JSON.stringify(pageRes.body);
      for (const marker of sensitiveMarkers) {
        expect(pageStr).not.toContain(marker);
      }
      const pageKeys = collectAllKeys(pageRes.body.data);
      for (const fk of FORBIDDEN_KEYS) {
        expect(pageKeys).not.toContain(fk);
      }
      expect(pageKeys).not.toContain('createdBy');
      expect(pageKeys).not.toContain('updatedBy');

      // 4. Enquiry Response Envelope
      const enquiryRes = await request(app)
        .post('/api/v1/public/enquiry')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          phone: '+91 99000 11223',
          subject: 'Volunteering Inquiry',
          message: 'I would like to participate in future medical checkup camps.',
          website_hp: ''
        });
      expect(enquiryRes.status).toBe(200);
      const enquiryStr = JSON.stringify(enquiryRes.body);
      for (const marker of sensitiveMarkers) {
        expect(enquiryStr).not.toContain(marker);
      }
      // Assert envelope contains ONLY success and message
      expect(Object.keys(enquiryRes.body).sort()).toEqual(['message', 'success']);
      expect(enquiryRes.body._id).toBeUndefined();
      expect(enquiryRes.body.data).toBeUndefined();
      const enquiryKeys = collectAllKeys(enquiryRes.body);
      expect(enquiryKeys).not.toContain('email');
      expect(enquiryKeys).not.toContain('phone');
      expect(enquiryKeys).not.toContain('ipAddress');
      expect(enquiryKeys).not.toContain('status');
      expect(enquiryKeys).not.toContain('notes');
    });
  });

  // ==========================================
  // SUITE 2: VISIBILITY & IMMEDIATE CACHE INVALIDATION
  // ==========================================
  describe('Visibility Filtering & Cache Invalidation', () => {
    it('unapproved and deactivated members never appear in public members list', async () => {
      const res = await request(app).get('/api/v1/public/members');
      expect(res.status).toBe(200);
      const names = res.body.data.map((m) => `${m.firstName} ${m.lastName}`);

      expect(names).toContain('Robert Langdon');
      expect(names).not.toContain('Sophie Neveu');
      expect(names).not.toContain('Silas Monk');
    });

    it('approving a member via admin makes them appear immediately without waiting for TTL', async () => {
      // Warm the public cache
      const initial = await request(app).get('/api/v1/public/members');
      expect(initial.body.data.some((m) => m.firstName === 'Sophie')).toBe(false);

      // Admin approves member
      const adminRes = await request(app)
        .put(`/api/v1/members/${activeUnapprovedMember._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ isApprovedForWebsite: true });
      expect(adminRes.status).toBe(200);

      // Immediate public read: cache must have been invalidated!
      const subsequent = await request(app).get('/api/v1/public/members');
      expect(subsequent.status).toBe(200);
      expect(subsequent.body.data.some((m) => m.firstName === 'Sophie')).toBe(true);
    });

    it('deactivating a member immediately removes them from the public members list', async () => {
      // Warm public cache
      await request(app).get('/api/v1/public/members');

      // Admin deactivates approved member
      await request(app)
        .post(`/api/v1/members/${activeUnapprovedMember._id}/deactivate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ deactivationReason: 'Relocated out of state' });

      // Immediate public read: member must be gone!
      const res = await request(app).get('/api/v1/public/members');
      expect(res.status).toBe(200);
      expect(res.body.data.some((m) => m.firstName === 'Sophie')).toBe(false);
    });

    it('unapproved or deleted projects return 404 on detail (never 403) to prevent existence discovery', async () => {
      // Unapproved project
      const unapprovedRes = await request(app).get(`/api/v1/public/projects/${unapprovedProject._id}`);
      expect(unapprovedRes.status).toBe(404);
      expect(unapprovedRes.body.error.code).toBe('NOT_FOUND');

      // Deleted project
      const deletedRes = await request(app).get(`/api/v1/public/projects/${deletedProject._id}`);
      expect(deletedRes.status).toBe(404);
      expect(deletedRes.body.error.code).toBe('NOT_FOUND');
    });

    it('draft or archived news/pages return 404 on detail', async () => {
      // Draft news
      const draftNewsRes = await request(app).get(`/api/v1/public/news/${draftNews.slug}`);
      expect(draftNewsRes.status).toBe(404);
      expect(draftNewsRes.body.error.code).toBe('NOT_FOUND');

      // Draft page
      const draftPageRes = await request(app).get(`/api/v1/public/pages/${draftPage.slug}`);
      expect(draftPageRes.status).toBe(404);
      expect(draftPageRes.body.error.code).toBe('NOT_FOUND');
    });

    it('renaming a project chairman immediately updates the public project detail via cache invalidation', async () => {
      // 1. Warm public project detail cache
      const cachedProjRes = await request(app).get(`/api/v1/public/projects/${approvedProject._id}`);
      expect(cachedProjRes.status).toBe(200);
      expect(cachedProjRes.body.data.chairmanName).toBe('Robert Langdon');

      // 2. Admin renames the member who chairs this project
      const updateRes = await request(app)
        .put(`/api/v1/members/${activeApprovedMember._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ firstName: 'Sir Robert', lastName: 'Langdon III' });
      expect(updateRes.status).toBe(200);

      // 3. Immediate public read: projects cache was invalidated and reflects the new chairman name!
      const freshProjRes = await request(app).get(`/api/v1/public/projects/${approvedProject._id}`);
      expect(freshProjRes.status).toBe(200);
      expect(freshProjRes.body.data.chairmanName).toBe('Sir Robert Langdon III');

      // Revert name back for other tests
      await request(app)
        .put(`/api/v1/members/${activeApprovedMember._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ firstName: 'Robert', lastName: 'Langdon' });
    });

    it('user update immediately invalidates the public news cache', async () => {
      // 1. Warm public news cache
      const cacheKey = `/api/v1/public/news/${publishedNews.slug}`;
      const initialNewsRes = await request(app).get(cacheKey);
      expect(initialNewsRes.status).toBe(200);
      expect(publicCache.get(cacheKey)).not.toBeNull();

      // 2. Admin updates the user who authored this news
      const updateRes = await request(app)
        .put(`/api/v1/users/${superAdminUser._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ isActive: true });
      expect(updateRes.status).toBe(200);

      // 3. Cache for news must be invalidated immediately
      expect(publicCache.get(cacheKey)).toBeNull();
    });
  });

  // ==========================================
  // SUITE 3: RE-SANITIZATION OF OUTPUT
  // ==========================================
  describe('Re-Sanitization of Stored HTML Before Public Delivery', () => {
    it('strips script tags injected directly into project description bypassing service', async () => {
      // Direct raw DB injection bypassing admin sanitization service
      const xssProject = await Project.create({
        title: 'XSS Attack Project',
        description: '<p>Normal text</p><script>alert("injected_script")</script><iframe src="https://evil.com"></iframe>',
        chairmanId: activeApprovedMember._id,
        startDate: new Date('2026-09-01'),
        endDate: new Date('2026-09-02'),
        venue: 'Park',
        isApprovedForWebsite: true,
        isDeleted: false,
        createdBy: superAdminUser._id
      });

      const res = await request(app).get(`/api/v1/public/projects/${xssProject._id}`);
      expect(res.status).toBe(200);
      expect(res.body.data.description).toContain('<p>Normal text</p>');
      expect(res.body.data.description).not.toContain('<script>');
      expect(res.body.data.description).not.toContain('injected_script');
      expect(res.body.data.description).not.toContain('<iframe>');
    });

    it('strips malicious markup injected directly into news article contentHtml', async () => {
      const xssNews = await NewsArticle.create({
        title: 'XSS Attack News',
        slug: 'xss-attack-news',
        contentHtml: '<p>Legit headline</p><img src="x" onerror="evilCode()" />',
        authorId: superAdminUser._id,
        status: 'Published',
        publishedAt: new Date(),
        createdBy: superAdminUser._id
      });

      const res = await request(app).get(`/api/v1/public/news/${xssNews.slug}`);
      expect(res.status).toBe(200);
      expect(res.body.data.contentHtml).toContain('<p>Legit headline</p>');
      expect(res.body.data.contentHtml).not.toContain('onerror');
      expect(res.body.data.contentHtml).not.toContain('evilCode');
    });
  });

  // ==========================================
  // SUITE 4: PUBLIC ENQUIRY & HONEYPOT
  // ==========================================
  describe('Public Contact Enquiry (POST /enquiry)', () => {
    it('successfully ingests valid enquiry, stores status New, and returns minimal success envelope', async () => {
      const res = await request(app)
        .post('/api/v1/public/enquiry')
        .send({
          name: 'Jane Smith',
          email: 'jane.smith@example.com',
          phone: '+91 91234 56789',
          subject: 'Volunteering Opportunities',
          message: 'I would like to participate in the upcoming medical camp.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Enquiry submitted successfully.');
      // Never return enquiry ID or echo submitted data
      expect(res.body.data).toBeUndefined();
      expect(res.body.id).toBeUndefined();

      // Verify stored in DB
      const doc = await Enquiry.findOne({ email: 'jane.smith@example.com' });
      expect(doc).toBeTruthy();
      expect(doc.status).toBe('New');
      expect(doc.name).toBe('Jane Smith');
      expect(doc.subject).toBe('Volunteering Opportunities');
    });

    it('silently drops submission when honeypot field website_hp is filled, storing nothing', async () => {
      const initialCount = await Enquiry.countDocuments();

      const res = await request(app)
        .post('/api/v1/public/enquiry')
        .send({
          name: 'Spam Bot',
          email: 'spambot@spamdomain.com',
          subject: 'Buy cheap watches',
          message: 'Visit our spam portal now!',
          website_hp: 'http://spamurl.com' // Honeypot filled!
        });

      // Returns same success response to not alert the bot
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Enquiry submitted successfully.');

      // Verify DB count did NOT increase
      const finalCount = await Enquiry.countDocuments();
      expect(finalCount).toBe(initialCount);
    });

    it('rejects invalid enquiry payload with HTTP 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post('/api/v1/public/enquiry')
        .send({
          name: '',
          email: 'invalid-email-address',
          subject: 'Hi',
          message: ''
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces strict rate limit: 6th request within 15 minutes returns HTTP 429 TOO_MANY_REQUESTS', async () => {
      const uniqueIp = '198.51.100.42';

      // Submit 5 requests
      for (let i = 1; i <= 5; i++) {
        const res = await request(app)
          .post('/api/v1/public/enquiry')
          .set('X-Forwarded-For', uniqueIp)
          .send({
            name: `User ${i}`,
            email: `user${i}@example.com`,
            subject: 'Subject',
            message: 'Inquiry message.'
          });
        expect(res.status).toBe(200);
      }

      // 6th request must be rate limited!
      const sixthRes = await request(app)
        .post('/api/v1/public/enquiry')
        .set('X-Forwarded-For', uniqueIp)
        .send({
          name: 'User 6',
          email: 'user6@example.com',
          subject: 'Subject',
          message: 'Inquiry message.'
        });

      expect(sixthRes.status).toBe(429);
      expect(sixthRes.body.success).toBe(false);
      expect(sixthRes.body.error.code).toBe('TOO_MANY_REQUESTS');
    });
  });

  // ==========================================
  // SUITE 5: PAGINATION, QUERY INJECTION & REGEX SAFETY
  // ==========================================
  describe('Pagination, Search & Query Injection Defense', () => {
    it('caps limit query parameter to hard maximum of 50', async () => {
      const res = await request(app).get('/api/v1/public/members?limit=100');
      expect(res.status).toBe(200);
      expect(res.body.pagination.limit).toBe(50);
    });

    it('handles regex special characters in search query without errors or regex injection', async () => {
      // Dangerous regex characters
      const dangerousSearches = ['.*', '[a-z', '(', '+++', '(?=abc)'];

      for (const dangerous of dangerousSearches) {
        const res = await request(app).get(`/api/v1/public/members?search=${encodeURIComponent(dangerous)}`);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        // Should not match anything unless literally named that
        expect(Array.isArray(res.body.data)).toBe(true);
      }
    });

    it('ignores unknown or malicious query parameters and does not leak them into Mongo filters', async () => {
      const res = await request(app).get('/api/v1/public/projects?unknownField=true&status=Upcoming&__proto__=evil');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ==========================================
  // SUITE 6: ETAG & 304 CACHE HANDLING
  // ==========================================
  describe('ETag, Cache-Control & HTTP 304 Handling', () => {
    it('sets Cache-Control: public, max-age=30 and returns 304 on matching If-None-Match header', async () => {
      // First request (Cache MISS)
      const firstRes = await request(app).get('/api/v1/public/settings');
      expect(firstRes.status).toBe(200);
      expect(firstRes.headers['cache-control']).toBe('public, max-age=30');
      const etag = firstRes.headers['etag'];
      expect(etag).toBeTruthy();

      // Second request with If-None-Match (Cache HIT -> 304 Not Modified)
      const secondRes = await request(app)
        .get('/api/v1/public/settings')
        .set('If-None-Match', etag);

      expect(secondRes.status).toBe(304);
      expect(secondRes.text).toBe('');

      // Third request without header returns 200 from cache
      const thirdRes = await request(app).get('/api/v1/public/settings');
      expect(thirdRes.status).toBe(200);
      expect(thirdRes.body.data.clubName).toBe('Rotary Club of Metropolis');
    });

    it('invalidates cache when admin updates settings and serves updated content with new ETag', async () => {
      // Warm cache
      const firstRes = await request(app).get('/api/v1/public/settings');
      const oldEtag = firstRes.headers['etag'];

      // Admin updates clubName
      const adminRes = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ clubName: 'Rotary Club of Metropolis Global' });
      expect(adminRes.status).toBe(200);

      // Subsequent public request must serve updated name and new ETag
      const freshRes = await request(app).get('/api/v1/public/settings');
      expect(freshRes.status).toBe(200);
      expect(freshRes.body.data.clubName).toBe('Rotary Club of Metropolis Global');
      expect(freshRes.headers['etag']).not.toBe(oldEtag);
    });

    it('accepts only known query parameters, normalizes cache keys, and caps cache at 500 entries (evicting oldest)', async () => {
      // 1. Send 1000 distinct junk queries to /api/v1/public/members?junkParam=...
      // Unknown query parameters are ignored during normalization, collapsing to the canonical key
      for (let i = 0; i < 1000; i++) {
        const res = await request(app).get(`/api/v1/public/members?junkParam=${i}&otherMalicious=${i}`);
        expect(res.status).toBe(200);
      }
      // Size must remain capped and well within 500 (in fact 1 entry because all normalized to /api/v1/public/members)
      expect(publicCache.size).toBeLessThanOrEqual(500);

      // 2. Direct simulation of 600 distinct legitimate cache keys
      for (let i = 0; i < 600; i++) {
        publicCache.set(`/api/v1/public/test-key-${i}`, { success: true, index: i }, 'test', 60000);
      }
      expect(publicCache.size).toBe(500);

      // Assert oldest entries (0-99) were evicted
      expect(publicCache.get('/api/v1/public/test-key-0')).toBeNull();
      expect(publicCache.get('/api/v1/public/test-key-50')).toBeNull();
      expect(publicCache.get('/api/v1/public/test-key-99')).toBeNull();

      // Assert newest entries remain present
      expect(publicCache.get('/api/v1/public/test-key-500')).not.toBeNull();
      expect(publicCache.get('/api/v1/public/test-key-599')).not.toBeNull();
    });
  });
});
