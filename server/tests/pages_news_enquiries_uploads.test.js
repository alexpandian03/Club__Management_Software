import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, disconnectTestDb } from './testDb.js';
import { seedDatabase } from '../scripts/seed.js';
import {
  User,
  Role,
  Member,
  DynamicPage,
  NewsArticle,
  Enquiry
} from '../src/models/index.js';
import {
  setStorageAdapter,
  resetStorageAdapter,
  getStorageFolder
} from '../src/utils/storageAdapter.js';

describe('Task 8: Dynamic Pages, News, Enquiries & Media Uploads', () => {
  let superAdminToken;
  let clubAdminToken;
  let contentManagerToken;
  let accountsManagerToken;
  let projectManagerToken;

  let superAdminUser;
  let clubAdminUser;
  let contentManagerUser;
  let accountsManagerUser;
  let projectManagerUser;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'mock_cloud';
  const validCloudinaryUrl = `https://res.cloudinary.com/${cloudName}/image/upload/v1/club_mgmt_dev/pages/hero.png`;
  const foreignImageUrl = 'https://malicious-site.com/image.png';

  // Minimal valid file buffers for testing
  const validPngBuffer = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2d450000000049454e44ae426082',
    'hex'
  );
  const validPdfBuffer = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF'
  );
  const spoofedBuffer = Buffer.from('This is a text file spoofing as a PNG file');
  const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024); // 5MB + 1KB

  beforeAll(async () => {
    await connectTestDb();
    await seedDatabase();

    // 1. Authenticate Super Admin and clear mustChangePassword
    const sa = await User.findOne({ email: 'admin@ourclub.org' });
    sa.mustChangePassword = false;
    await sa.save();
    superAdminUser = sa;

    const saLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ourclub.org', password: process.env.SUPER_ADMIN_PASSWORD || 'InitialPassword123!' });
    superAdminToken = saLogin.body.data.accessToken;

    // 2. Create and authenticate role users
    const createAndAuthUser = async (email, roleName, memberData = null) => {
      const role = await Role.findOne({ name: roleName });
      let memberId = null;
      if (memberData) {
        const member = await Member.create(memberData);
        memberId = member._id;
      }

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
      if (memberId) {
        user.memberId = memberId;
      }
      await user.save();

      const login = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });

      return { token: login.body.data.accessToken, user };
    };

    const ca = await createAndAuthUser('clubadmin@ourclub.org', 'Club Admin', {
      firstName: 'Alice',
      lastName: 'Admin',
      email: 'alice.admin@example.com',
      phone: '+91 98765 43210',
      status: 'Active'
    });
    clubAdminToken = ca.token;
    clubAdminUser = ca.user;

    const cm = await createAndAuthUser('content@ourclub.org', 'Content Manager', {
      firstName: 'Charlie',
      lastName: 'Content',
      email: 'charlie.content@example.com',
      phone: '+91 98765 43211',
      status: 'Active'
    });
    contentManagerToken = cm.token;
    contentManagerUser = cm.user;

    const am = await createAndAuthUser('accounts@ourclub.org', 'Accounts Manager');
    accountsManagerToken = am.token;
    accountsManagerUser = am.user;

    const pm = await createAndAuthUser('project@ourclub.org', 'Project Manager');
    projectManagerToken = pm.token;
    projectManagerUser = pm.user;
  });

  afterAll(async () => {
    resetStorageAdapter();
    await clearTestDb();
    await disconnectTestDb();
  });

  // ==========================================
  // SUITE 1: DYNAMIC PAGES
  // ==========================================
  describe('Dynamic Pages CRUD & Invariants', () => {
    it('allows Content Manager to create a dynamic page with valid slug and content', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Community Youth Scholarship',
          slug: 'youth-scholarship',
          contentHtml: '<p>Providing higher education grants to deserving students.</p>',
          heroImageUrl: validCloudinaryUrl,
          buttons: [{ label: 'Apply Online', url: 'https://example.com/apply' }],
          seo: {
            metaTitle: 'Youth Scholarship Program',
            metaDescription: 'Annual club scholarship applications open.'
          },
          status: 'Draft'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.slug).toBe('youth-scholarship');
      expect(res.body.data.title).toBe('Community Youth Scholarship');
      expect(res.body.data.status).toBe('Draft');
      expect(res.body.data.publishedAt).toBeNull();
    });

    it('auto-generates slug from title when slug is omitted', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'History of Our Club 1975',
          contentHtml: '<p>Founded in 1975 with twenty dedicated charter members.</p>',
          status: 'Draft'
        });

      expect(res.status).toBe(201);
      expect(res.body.data.slug).toBe('history-of-our-club-1975');
    });

    it('rejects reserved slugs with HTTP 400 RESERVED_SLUG (explicit slug)', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'System Admin Panel',
          slug: 'admin',
          contentHtml: '<p>Reserved page</p>'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('RESERVED_SLUG');
    });

    it('rejects reserved slugs with HTTP 400 RESERVED_SLUG when generated from title', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Contact',
          contentHtml: '<p>Contact info</p>'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('RESERVED_SLUG');
    });

    it('rejects duplicate slugs with HTTP 409 SLUG_EXISTS', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Duplicate Youth Scholarship',
          slug: 'youth-scholarship',
          contentHtml: '<p>Another attempt with duplicate slug</p>'
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SLUG_EXISTS');
    });

    it('sanitizes contentHtml on create, stripping scripts, iframes, and foreign image domains', async () => {
      const dirtyHtml = `
        <p>Legitimate text</p>
        <script>alert('xss')</script>
        <iframe src="https://evil.com"></iframe>
        <img src="${validCloudinaryUrl}" alt="Allowed" />
        <img src="${foreignImageUrl}" alt="Blocked" />
        <a href="javascript:alert('pwned')">Click here</a>
      `;

      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Sanitization Verification Page',
          slug: 'sanitization-test-page',
          contentHtml: dirtyHtml
        });

      expect(res.status).toBe(201);
      const savedHtml = res.body.data.contentHtml;
      expect(savedHtml).toContain('<p>Legitimate text</p>');
      expect(savedHtml).not.toContain('<script>');
      expect(savedHtml).not.toContain('<iframe>');
      expect(savedHtml).not.toContain(foreignImageUrl);
      expect(savedHtml).not.toContain('javascript:');
      expect(savedHtml).toContain(validCloudinaryUrl);
    });

    it('sanitizes contentHtml on update as well', async () => {
      const created = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Page To Update',
          slug: 'page-to-update',
          contentHtml: '<p>Initial clean content</p>'
        });

      const res = await request(app)
        .put(`/api/v1/pages/${created.body.data._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          contentHtml: '<p>Updated content</p><script>hack()</script>'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.contentHtml).toContain('<p>Updated content</p>');
      expect(res.body.data.contentHtml).not.toContain('<script>');
    });

    it('stamps publishedAt = now() on first publish, and preserves it when re-saved', async () => {
      const draft = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Publish Date Test Page',
          slug: 'publish-date-test',
          contentHtml: '<p>Draft body</p>',
          status: 'Draft'
        });
      expect(draft.body.data.publishedAt).toBeNull();

      // First publish
      const published = await request(app)
        .put(`/api/v1/pages/${draft.body.data._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ status: 'Published' });

      expect(published.status).toBe(200);
      expect(published.body.data.status).toBe('Published');
      expect(published.body.data.publishedAt).toBeTruthy();
      const firstPublishedAt = published.body.data.publishedAt;

      // Re-save published page
      const resaved = await request(app)
        .put(`/api/v1/pages/${draft.body.data._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ title: 'Publish Date Test Page (Edited)' });

      expect(resaved.status).toBe(200);
      expect(resaved.body.data.publishedAt).toBe(firstPublishedAt);
    });

    it('soft-deletes page via DELETE, setting status to Archived', async () => {
      const created = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Page To Archive',
          slug: 'page-to-archive',
          contentHtml: '<p>Will be archived</p>',
          status: 'Published'
        });

      const del = await request(app)
        .delete(`/api/v1/pages/${created.body.data._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(del.status).toBe(200);
      expect(del.body.success).toBe(true);
      expect(del.body.data.status).toBe('Archived');

      // Verify document still exists in MongoDB
      const doc = await DynamicPage.findById(created.body.data._id);
      expect(doc).toBeTruthy();
      expect(doc.status).toBe('Archived');
    });

    it('rejects button URLs with invalid schemes (e.g. javascript: or ftp:)', async () => {
      const res = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Invalid Button Page',
          slug: 'invalid-button-page',
          contentHtml: '<p>Button test</p>',
          buttons: [{ label: 'Evil', url: 'javascript:void(0)' }]
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces RBAC: Accounts Manager and Project Manager receive 403 FORBIDDEN on pages:manage', async () => {
      const am = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ title: 'AM Page', contentHtml: '<p>Text</p>' });
      expect(am.status).toBe(403);

      const pm = await request(app)
        .post('/api/v1/pages')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ title: 'PM Page', contentHtml: '<p>Text</p>' });
      expect(pm.status).toBe(403);
    });

    it('lists pages with status filter and pagination', async () => {
      const res = await request(app)
        .get('/api/v1/pages?status=Draft&page=1&limit=5')
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.page).toBe(1);
    });
  });

  // ==========================================
  // SUITE 2: NEWS ARTICLES
  // ==========================================
  describe('News Articles CRUD & Invariants', () => {
    it('creates news article with tags normalized and authorId defaulting to current user', async () => {
      const res = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Rotary Blood Donation Camp 2026',
          contentHtml: '<p>Over 150 pints collected during the community drive.</p>',
          category: 'Service',
          tags: ['Service', ' Blood ', 'HEALTH', 'service', 'rotary'],
          status: 'Published'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.slug).toBe('rotary-blood-donation-camp-2026');
      expect(res.body.data.publishedAt).toBeTruthy();
      // Normalized: lowercase, trimmed, deduplicated
      expect(res.body.data.tags).toEqual(['service', 'blood', 'health', 'rotary']);
      expect(String(res.body.data.authorId._id || res.body.data.authorId)).toBe(String(contentManagerUser._id));
    });

    it('rejects reserved slugs for news articles with 400 RESERVED_SLUG', async () => {
      const res = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'News Article',
          slug: 'news',
          contentHtml: '<p>Reserved slug</p>'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('RESERVED_SLUG');
    });

    it('rejects duplicate slugs for news with 409 SLUG_EXISTS', async () => {
      const res = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Duplicate Camp',
          slug: 'rotary-blood-donation-camp-2026',
          contentHtml: '<p>Duplicate slug</p>'
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SLUG_EXISTS');
    });

    it('soft-deletes news article via DELETE, setting status to Archived', async () => {
      const created = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({
          title: 'Article To Archive',
          slug: 'article-to-archive',
          contentHtml: '<p>Archive me</p>'
        });

      const del = await request(app)
        .delete(`/api/v1/news/${created.body.data._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(del.status).toBe(200);
      expect(del.body.data.status).toBe('Archived');

      const doc = await NewsArticle.findById(created.body.data._id);
      expect(doc.status).toBe('Archived');
    });

    it('enforces RBAC: Accounts Manager and Project Manager receive 403 on news:manage', async () => {
      const am = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ title: 'AM News', contentHtml: '<p>Text</p>' });
      expect(am.status).toBe(403);

      const pm = await request(app)
        .post('/api/v1/news')
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ title: 'PM News', contentHtml: '<p>Text</p>' });
      expect(pm.status).toBe(403);
    });

    it('filters news articles by status, category, and tag', async () => {
      const res = await request(app)
        .get('/api/v1/news?status=Published&category=Service&tag=health')
        .set('Authorization', `Bearer ${contentManagerToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ==========================================
  // SUITE 3: ENQUIRY INBOX (ADMIN SIDE)
  // ==========================================
  describe('Enquiry Inbox & Note Attribution', () => {
    let testEnquiry;

    beforeEach(async () => {
      // Seed a test enquiry directly in DB (public ingestion comes in Task 9)
      testEnquiry = await Enquiry.create({
        name: 'John Doe',
        email: 'john.doe@example.com',
        phone: '+91 99887 76655',
        subject: 'Membership Information',
        message: 'I would like to inquire about joining the club.',
        status: 'New',
        ipAddress: '127.0.0.1'
      });
    });

    it('allows Super Admin and Club Admin full access to read and patch status with notes', async () => {
      // Club Admin patches status and appends a note
      const patchRes = await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          status: 'In Progress',
          note: 'Called John on 19 Nov. Invited to Thursday meeting.'
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.success).toBe(true);
      expect(patchRes.body.data.status).toBe('In Progress');
      expect(patchRes.body.data.notes.length).toBe(1);

      const note = patchRes.body.data.notes[0];
      expect(note.note).toBe('Called John on 19 Nov. Invited to Thursday meeting.');
      expect(String(note.authorId._id || note.authorId)).toBe(String(clubAdminUser._id));
      // Author name resolved from member display name (Alice Admin)
      expect(note.authorName).toBe('Alice Admin');
      // MANDATORY PRIVACY INVARIANT: Staff email is NEVER stored!
      expect(note.authorName).not.toContain('@');
      expect(note.authorName).not.toContain(clubAdminUser.email);
    });

    it('appends notes without overwriting previous notes (append-only)', async () => {
      // First note by Club Admin
      await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${clubAdminToken}`)
        .send({
          status: 'In Progress',
          note: 'First contact attempt.'
        });

      // Second note by Super Admin
      const secondRes = await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: 'Resolved',
          note: 'Prospect attended meeting and submitted application.'
        });

      expect(secondRes.status).toBe(200);
      expect(secondRes.body.data.status).toBe('Resolved');
      expect(secondRes.body.data.notes.length).toBe(2);
      expect(secondRes.body.data.notes[0].note).toBe('First contact attempt.');
      expect(secondRes.body.data.notes[1].note).toBe('Prospect attended meeting and submitted application.');
      // Super Admin fallback authorName is role name ('Super Admin')
      expect(secondRes.body.data.notes[1].authorName).toBe('Super Admin');
      expect(secondRes.body.data.notes[1].authorName).not.toContain(superAdminUser.email);
    });

    it('enforces RBAC: Content Manager has read-only access (GET allowed, PATCH returns 403)', async () => {
      // Content Manager can read
      const getRes = await request(app)
        .get(`/api/v1/enquiries/${testEnquiry._id}`)
        .set('Authorization', `Bearer ${contentManagerToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.name).toBe('John Doe');

      // Content Manager cannot patch (403 FORBIDDEN)
      const patchRes = await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .send({ status: 'Resolved' });
      expect(patchRes.status).toBe(403);
    });

    it('enforces RBAC: Accounts Manager and Project Manager receive 403 on all enquiry endpoints', async () => {
      // Accounts Manager: 403 on GET and PATCH
      const amGet = await request(app)
        .get('/api/v1/enquiries')
        .set('Authorization', `Bearer ${accountsManagerToken}`);
      expect(amGet.status).toBe(403);

      const amPatch = await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .send({ status: 'Resolved' });
      expect(amPatch.status).toBe(403);

      // Project Manager: 403 on GET and PATCH
      const pmGet = await request(app)
        .get('/api/v1/enquiries')
        .set('Authorization', `Bearer ${projectManagerToken}`);
      expect(pmGet.status).toBe(403);

      const pmPatch = await request(app)
        .patch(`/api/v1/enquiries/${testEnquiry._id}/status`)
        .set('Authorization', `Bearer ${projectManagerToken}`)
        .send({ status: 'Resolved' });
      expect(pmPatch.status).toBe(403);
    });

    it('confirms zero admin delete and zero admin create routes exist', async () => {
      // No admin POST /api/v1/enquiries (404)
      const postRes = await request(app)
        .post('/api/v1/enquiries')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ name: 'Direct Admin Create' });
      expect(postRes.status).toBe(404);

      // No admin DELETE /api/v1/enquiries/:id (404)
      const delRes = await request(app)
        .delete(`/api/v1/enquiries/${testEnquiry._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delRes.status).toBe(404);
    });
  });

  // ==========================================
  // SUITE 4: MEDIA UPLOADS & ADAPTER INTEGRITY
  // ==========================================
  describe('Media Uploads, Magic Bytes & Storage Adapter', () => {
    let mockAdapterSpy;

    beforeEach(() => {
      // Create a spy storage adapter to verify calls
      mockAdapterSpy = {
        upload: vi.fn().mockImplementation(async (buffer, folder, { mimeType, extension }) => {
          const targetFolder = getStorageFolder(folder);
          const mockPublicId = `${targetFolder}/mock-uuid-12345`;
          const isPdf = mimeType === 'application/pdf' || extension === 'pdf';
          const resourceType = isPdf ? 'raw' : 'image';
          return {
            url: `https://res.cloudinary.com/${cloudName}/${resourceType}/upload/v1/${mockPublicId}.${extension}`,
            publicId: mockPublicId,
            bytes: buffer.length,
            format: extension
          };
        })
      };
      setStorageAdapter(mockAdapterSpy);
    });

    afterEach(() => {
      resetStorageAdapter();
    });

    it('successfully uploads valid PNG image to pages folder and returns 201 Created', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'pages')
        .attach('file', validPngBuffer, 'banner.png');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.url).toContain(`https://res.cloudinary.com/${cloudName}/`);
      expect(res.body.data.format).toBe('png');
      expect(mockAdapterSpy.upload).toHaveBeenCalledTimes(1);
    });

    it('successfully uploads valid PDF to receipts folder', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${accountsManagerToken}`)
        .field('folder', 'receipts')
        .attach('file', validPdfBuffer, 'voucher.pdf');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.format).toBe('pdf');
      expect(mockAdapterSpy.upload).toHaveBeenCalledTimes(1);
    });

    it('rejects PDF uploads in disallowed folders (e.g. pages) with 415 and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'pages')
        .attach('file', validPdfBuffer, 'document.pdf');

      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
      // Storage adapter must NOT have been called!
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });

    it('rejects spoofed file extensions (text content named .png) with 415 and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'news')
        .attach('file', spoofedBuffer, 'spoofed.png');

      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
      // Storage adapter must NOT have been called!
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });

    it('rejects files exceeding 5MB limit with 413 FILE_TOO_LARGE and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'projects')
        .attach('file', oversizedBuffer, 'huge.png');

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('FILE_TOO_LARGE');
      // Storage adapter must NOT have been called!
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });

    it('rejects invalid upload folders with 400 INVALID_FOLDER and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'system_root')
        .attach('file', validPngBuffer, 'icon.png');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_FOLDER');
      // Storage adapter must NOT have been called!
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });

    it('rejects upload when no file is attached with 400 NO_FILE_UPLOADED and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .set('Authorization', `Bearer ${contentManagerToken}`)
        .field('folder', 'members');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_FILE_UPLOADED');
      // Storage adapter must NOT have been called!
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });

    it('rejects unauthenticated upload requests with 401 UNAUTHORIZED and NEVER calls adapter', async () => {
      const res = await request(app)
        .post('/api/v1/uploads')
        .field('folder', 'pages')
        .attach('file', validPngBuffer, 'unauth.png');

      expect(res.status).toBe(401);
      expect(mockAdapterSpy.upload).not.toHaveBeenCalled();
    });
  });
});
