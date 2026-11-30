import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectTestDb, disconnectTestDb, clearTestDb, getTestUri } from './testDb.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import {
  User,
  Role,
  Member,
  SubscriptionPlan,
  Subscription,
  Payment,
  PaymentReversal,
  AccountTransaction,
  ClubSettings,
  RefreshToken
} from '../src/models/index.js';
import { getClub, invalidateClubCache } from '../src/dal/services/clubService.js';
import {
  generateReceiptNumber,
  generateReversalNumber,
  calculateFiscalYearLabel
} from '../src/dal/services/counterService.js';
import { seedDatabase } from '../scripts/seed.js';
import { resetSuperAdmin } from '../scripts/reset-admin.js';

describe('Database Layer, DAL Services & Seed Infrastructure', () => {
  beforeAll(async () => {
    await connectTestDb();
    await Member.init();
    await Subscription.init();
    await Payment.init();
    await PaymentReversal.init();
  }, 60000);

  afterAll(async () => {
    await disconnectTestDb();
  }, 30000);

  beforeEach(async () => {
    await clearTestDb();
    invalidateClubCache();
  });

  describe('1. Unique Constraints & Indexes', () => {
    it('enforces unique email on members when present', async () => {
      await Member.create({
        firstName: 'John',
        lastName: 'Doe',
        phone: '+91 99999 11111',
        email: 'member@test.com'
      });

      await expect(
        Member.create({
          firstName: 'Jane',
          lastName: 'Smith',
          phone: '+91 99999 22222',
          email: 'member@test.com'
        })
      ).rejects.toThrow();
    });

    it('allows multiple members without an email (sparse index behavior)', async () => {
      const member1 = await Member.create({
        firstName: 'Elder',
        lastName: 'One',
        phone: '+91 99999 33333',
        email: null
      });

      const member2 = await Member.create({
        firstName: 'Elder',
        lastName: 'Two',
        phone: '+91 99999 44444',
        email: null
      });

      expect(member1._id).toBeDefined();
      expect(member2._id).toBeDefined();
      expect(member1.email).toBeNull();
      expect(member2.email).toBeNull();
    });

    it('rejects duplicate subscription plan assignment for the same (memberId, planId)', async () => {
      const member = await Member.create({
        firstName: 'Test',
        lastName: 'Member',
        phone: '+91 99999 55555'
      });

      const plan = await SubscriptionPlan.create({
        title: 'Annual Dues',
        fiscalYear: '2026-27',
        amountPayable: 1000000,
        startDate: new Date('2026-04-01'),
        endDate: new Date('2027-03-31')
      });

      await Subscription.create({
        memberId: member._id,
        planId: plan._id,
        title: 'Annual Dues',
        fiscalYear: '2026-27',
        amountPayable: 1000000,
        amountPaid: 0,
        startDate: new Date('2026-04-01'),
        endDate: new Date('2027-03-31'),
        dueDate: new Date('2026-05-31')
      });

      // Duplicate assignment of same plan to same member must reject
      await expect(
        Subscription.create({
          memberId: member._id,
          planId: plan._id,
          title: 'Annual Dues',
          fiscalYear: '2026-27',
          amountPayable: 1000000,
          amountPaid: 0,
          startDate: new Date('2026-04-01'),
          endDate: new Date('2027-03-31'),
          dueDate: new Date('2026-05-31')
        })
      ).rejects.toThrow();
    });
  });

  describe('2. Monetary Integer Paise Validators', () => {
    it('rejects floating-point currency amounts on Payment', async () => {
      const payment = new Payment({
        subscriptionId: new mongoose.Types.ObjectId(),
        memberId: new mongoose.Types.ObjectId(),
        receiptNumber: 'REC-2026-00001',
        amount: 5000.5, // float rejected
        receivedBy: new mongoose.Types.ObjectId()
      });

      await expect(payment.validate()).rejects.toThrow(/must be an integer/);
    });

    it('rejects zero or negative payments', async () => {
      const zeroPayment = new Payment({
        subscriptionId: new mongoose.Types.ObjectId(),
        memberId: new mongoose.Types.ObjectId(),
        receiptNumber: 'REC-2026-00002',
        amount: 0,
        receivedBy: new mongoose.Types.ObjectId()
      });
      await expect(zeroPayment.validate()).rejects.toThrow();

      const negativePayment = new Payment({
        subscriptionId: new mongoose.Types.ObjectId(),
        memberId: new mongoose.Types.ObjectId(),
        receiptNumber: 'REC-2026-00003',
        amount: -50000,
        receivedBy: new mongoose.Types.ObjectId()
      });
      await expect(negativePayment.validate()).rejects.toThrow();
    });

    it('rejects floating-point or negative amounts on Subscription and AccountTransaction', async () => {
      const sub = new Subscription({
        memberId: new mongoose.Types.ObjectId(),
        planId: new mongoose.Types.ObjectId(),
        amountPayable: 100000.75, // float rejected
        amountPaid: -100, // negative rejected
        startDate: new Date(),
        endDate: new Date(),
        dueDate: new Date()
      });
      await expect(sub.validate()).rejects.toThrow();

      const txn = new AccountTransaction({
        type: 'Income',
        category: 'Donation',
        amount: 2500.25, // float rejected
        description: 'Test donation',
        createdBy: new mongoose.Types.ObjectId()
      });
      await expect(txn.validate()).rejects.toThrow();
    });
  });

  describe('3. Immutability Guards', () => {
    it('blocks updateOne and deleteOne on Payment documents', async () => {
      const payment = await Payment.create({
        subscriptionId: new mongoose.Types.ObjectId(),
        memberId: new mongoose.Types.ObjectId(),
        receiptNumber: 'REC-2026-00011',
        amount: 1000000,
        receivedBy: new mongoose.Types.ObjectId()
      });

      // Update attempt must fail
      await expect(
        Payment.updateOne({ _id: payment._id }, { $set: { amount: 2000000 } })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);

      // findOneAndUpdate attempt must fail
      await expect(
        Payment.findOneAndUpdate({ _id: payment._id }, { $set: { amount: 2000000 } })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);

      // Delete attempt must fail
      await expect(
        Payment.deleteOne({ _id: payment._id })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);
    });

    it('blocks updateOne and deleteOne on PaymentReversal documents', async () => {
      const reversal = await PaymentReversal.create({
        originalPaymentId: new mongoose.Types.ObjectId(),
        subscriptionId: new mongoose.Types.ObjectId(),
        reversalVoucherNumber: 'REV-2026-00001',
        amount: 1000000,
        reason: 'Authorized cheque bounce reversal',
        authorizedBy: new mongoose.Types.ObjectId()
      });

      await expect(
        PaymentReversal.updateOne({ _id: reversal._id }, { $set: { reason: 'Changed reason' } })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);

      await expect(
        PaymentReversal.deleteOne({ _id: reversal._id })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);
    });

    it('blocks update and delete on auto-generated AccountTransaction, allows manual entries', async () => {
      const autoTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Subscription',
        amount: 1000000,
        description: 'Auto subscription payment',
        isAutoGenerated: true,
        createdBy: new mongoose.Types.ObjectId()
      });

      // Auto-generated record cannot be updated or deleted
      await expect(
        AccountTransaction.updateOne({ _id: autoTxn._id }, { $set: { amount: 2000000 } })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);

      await expect(
        AccountTransaction.deleteOne({ _id: autoTxn._id })
      ).rejects.toThrow(/IMMUTABLE_RECORD/);

      // Manual ledger entry CAN be updated
      const manualTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Travel & Marketing',
        amount: 50000,
        description: 'Manual travel bill',
        isAutoGenerated: false,
        createdBy: new mongoose.Types.ObjectId()
      });

      const updateRes = await AccountTransaction.updateOne(
        { _id: manualTxn._id },
        { $set: { description: 'Updated travel bill' } }
      );
      expect(updateRes.modifiedCount).toBe(1);
    });
  });

  describe('4. Counter Service & Fiscal Year Numbering', () => {
    it('correctly calculates calendar vs non-calendar fiscal year labels', () => {
      const novDate = new Date('2026-11-17T10:00:00Z');
      const febDate = new Date('2027-02-10T10:00:00Z');

      // Month 1 = calendar year
      expect(calculateFiscalYearLabel(novDate, 1)).toBe('2026');
      expect(calculateFiscalYearLabel(febDate, 1)).toBe('2027');

      // Month 4 = Indian fiscal year (Apr to Mar)
      expect(calculateFiscalYearLabel(novDate, 4)).toBe('2026-27');
      expect(calculateFiscalYearLabel(febDate, 4)).toBe('2026-27');
    });

    it('handles concurrent calls producing unique sequential numbers', async () => {
      await ClubSettings.create({
        clubName: 'Test Club',
        email: 'club@test.org',
        phone: '1234567890',
        address: '123 Street',
        fiscalYearStartMonth: 1
      });

      // Execute 10 concurrent receipt requests
      const promises = Array.from({ length: 10 }).map(() => generateReceiptNumber());
      const results = await Promise.all(promises);

      // Assert all 10 are unique
      const uniqueReceipts = new Set(results);
      expect(uniqueReceipts.size).toBe(10);

      // Assert sequential ordering format: REC-YYYY-00001 to REC-YYYY-00010
      expect(results).toContain('REC-2026-00001');
      expect(results).toContain('REC-2026-00010');
    });

    it('leaves no sequence gap when an atomic transaction commits or rolls back', async () => {
      await ClubSettings.create({
        clubName: 'Test Club',
        email: 'club@test.org',
        phone: '1234567890',
        address: '123 Street',
        fiscalYearStartMonth: 1
      });

      // 1. Successful transaction
      const session1 = await mongoose.startSession();
      let receipt1;
      await session1.withTransaction(async () => {
        receipt1 = await generateReceiptNumber(session1);
      });
      await session1.endSession();
      expect(receipt1).toBe('REC-2026-00001');

      // 2. Aborted transaction
      const session2 = await mongoose.startSession();
      try {
        await session2.withTransaction(async () => {
          await generateReceiptNumber(session2);
          throw new Error('Simulated payment failure before commit');
        });
      } catch {
        // Expected transaction abort
      } finally {
        await session2.endSession();
      }

      // 3. Next transaction gets sequence 2 (no gap was left from aborted transaction)
      const session3 = await mongoose.startSession();
      let receipt3;
      await session3.withTransaction(async () => {
        receipt3 = await generateReceiptNumber(session3);
      });
      await session3.endSession();
      expect(receipt3).toBe('REC-2026-00002');
    });

    it('generates sequential reversal voucher numbers (REV-YYYY-00001)', async () => {
      const voucher1 = await generateReversalNumber();
      const voucher2 = await generateReversalNumber();

      expect(voucher1).toBe('REV-2026-00001');
      expect(voucher2).toBe('REV-2026-00002');
    });
  });

  describe('5. getClub() Caching & Invalidation', () => {
    it('caches the ClubSettings document in memory and invalidates on demand', async () => {
      await ClubSettings.create({
        clubName: 'Initial Club Name',
        email: 'initial@club.org',
        phone: '1111111111',
        address: 'Initial Address'
      });

      const club1 = await getClub();
      expect(club1.clubName).toBe('Initial Club Name');

      // Update directly in DB
      await ClubSettings.updateOne({}, { $set: { clubName: 'Updated Club Name' } });

      // Immediate read without cache invalidation returns cached value
      const club2 = await getClub();
      expect(club2.clubName).toBe('Initial Club Name');

      // Invalidate cache
      invalidateClubCache();

      // Next read retrieves fresh value
      const club3 = await getClub();
      expect(club3.clubName).toBe('Updated Club Name');
    });
  });

  describe('6. Idempotent Seeding & Admin Reset Scripts', () => {
    it('seedDatabase creates 5 roles, 1 club settings, and 1 super admin with mustChangePassword: true', async () => {
      await seedDatabase();

      const roles = await Role.find();
      expect(roles).toHaveLength(5);

      const superAdminRole = roles.find((r) => r.name === 'Super Admin');
      expect(superAdminRole).toBeDefined();
      expect(superAdminRole.permissions).toContain('*');
      expect(superAdminRole.isSystemRole).toBe(true);

      const club = await ClubSettings.findOne();
      expect(club).toBeDefined();
      expect(club.clubName).toBe('CHANGE ME CLUB NAME');
      expect(club.email).toBe('admin@changeme.org');
      expect(club.phone).toBe('');
      expect(club.address).toBe('CHANGE ME ADDRESS');
      expect(club.fiscalYearStartMonth).toBe(1);

      const admin = await User.findOne({ email: 'admin@ourclub.org' }).select('+passwordHash');
      expect(admin).toBeDefined();
      expect(admin.mustChangePassword).toBe(true);
      expect(admin.passwordHash).toBeDefined();
    });

    it('seedDatabase is idempotent and preserves exact counts when run multiple times', async () => {
      // First run
      await seedDatabase();

      // Second run
      await seedDatabase();

      const rolesCount = await Role.countDocuments();
      const clubCount = await ClubSettings.countDocuments();
      const userCount = await User.countDocuments();

      expect(rolesCount).toBe(5);
      expect(clubCount).toBe(1);
      expect(userCount).toBe(1);
    });

    it('seedDatabase creates roles only when missing and never overwrites existing role without --sync-roles', async () => {
      await seedDatabase();

      // Manually modify Content Manager role
      const contentRole = await Role.findOne({ name: 'Content Manager' });
      contentRole.description = 'Custom Modified Description';
      contentRole.permissions = ['settings:read', 'custom:permission'];
      await contentRole.save();

      // Running seedDatabase() without syncRoles must preserve existing role untouched
      await seedDatabase();
      const unchanged = await Role.findOne({ name: 'Content Manager' });
      expect(unchanged.description).toBe('Custom Modified Description');
      expect(unchanged.permissions).toEqual(['settings:read', 'custom:permission']);

      // Running seedDatabase({ syncRoles: true }) deliberately updates permissions and description
      await seedDatabase({ syncRoles: true });
      const synced = await Role.findOne({ name: 'Content Manager' });
      expect(synced.description).toBe('Webmaster managing dynamic custom pages, news articles, and viewing incoming inquiries.');
      expect(synced.permissions).toContain('pages:read');
      expect(synced.permissions).not.toContain('custom:permission');
    });

    describe('Role Permission Catalog & PRD Matrix Verification', () => {
      it('Super Admin has exact permission list [*]', async () => {
        await seedDatabase();
        const role = await Role.findOne({ name: 'Super Admin' });
        expect(role.permissions).toEqual(['*']);
      });

      it('Club Admin has exact 24 permissions (loses payments:create)', async () => {
        await seedDatabase();
        const role = await Role.findOne({ name: 'Club Admin' });
        expect(role.permissions).toEqual([
          'settings:read',
          'users:read',
          'roles:read',
          'members:read',
          'members:manage',
          'members:export',
          'subscriptions:read',
          'subscriptions:manage',
          'payments:read',
          'accounts:read',
          'projects:read',
          'projects:create',
          'projects:update',
          'projects:delete',
          'meetings:read',
          'meetings:manage',
          'meetings:delete',
          'pages:read',
          'pages:manage',
          'news:read',
          'news:manage',
          'enquiries:read',
          'enquiries:manage',
          'uploads:create',
          'dashboard:read'
        ]);
        expect(role.permissions).not.toContain('payments:create');
      });

      it('Accounts Manager keeps accounts:manage and has project_expense_create', async () => {
        await seedDatabase();
        const role = await Role.findOne({ name: 'Accounts Manager' });
        expect(role.permissions).toEqual([
          'settings:read',
          'members:read',
          'subscriptions:read',
          'subscriptions:manage',
          'payments:read',
          'payments:create',
          'payments:reverse',
          'accounts:read',
          'accounts:manage',
          'project_expense_create',
          'projects:read',
          'meetings:read',
          'uploads:create',
          'dashboard:read'
        ]);
        expect(role.permissions).toContain('accounts:manage');
        expect(role.permissions).toContain('project_expense_create');
      });

      it('Project Manager has exact permissions with accounts:read (scoped to project in service layer)', async () => {
        await seedDatabase();
        const role = await Role.findOne({ name: 'Project Manager' });
        expect(role.permissions).toEqual([
          'settings:read',
          'members:read',
          'accounts:read',
          'project_expense_create',
          'projects:read',
          'projects:create',
          'projects:update',
          'projects:delete',
          'meetings:read',
          'uploads:create',
          'dashboard:read'
        ]);
        expect(role.permissions).toContain('accounts:read');
      });

      it('Content Manager has exact permissions including members:read, projects:read, meetings:read', async () => {
        await seedDatabase();
        const role = await Role.findOne({ name: 'Content Manager' });
        expect(role.permissions).toEqual([
          'settings:read',
          'members:read',
          'projects:read',
          'meetings:read',
          'pages:read',
          'pages:manage',
          'news:read',
          'news:manage',
          'enquiries:read',
          'uploads:create',
          'dashboard:read'
        ]);
        expect(role.permissions).toContain('members:read');
        expect(role.permissions).toContain('projects:read');
        expect(role.permissions).toContain('meetings:read');
      });
    });

    describe('Seed CLI Execution Path', () => {
      it('runs seed script via CLI path successfully with required environment variables', async () => {
        const testUri = getTestUri();
        expect(testUri).toBeDefined();

        const serverRoot = path.resolve(__dirname, '..');
        const seedScript = path.join(serverRoot, 'scripts', 'seed.js');

        const { stdout } = await execFileAsync(
          process.execPath,
          [seedScript],
          {
            cwd: serverRoot,
            env: {
              ...process.env,
              MONGODB_URI: testUri,
              SUPER_ADMIN_EMAIL: 'admin@ourclub.org',
              SUPER_ADMIN_PASSWORD: 'InitialPassword123!'
            }
          }
        );

        expect(stdout).toBeDefined();
        const admin = await User.findOne({ email: 'admin@ourclub.org' });
        expect(admin).toBeDefined();
        expect(admin.mustChangePassword).toBe(true);
      });

      it('fails seed script via CLI when SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD is missing', async () => {
        const testUri = getTestUri();
        const serverRoot = path.resolve(__dirname, '..');
        const seedScript = path.join(serverRoot, 'scripts', 'seed.js');

        await expect(
          execFileAsync(
            process.execPath,
            [seedScript],
            {
              cwd: serverRoot,
              env: {
                ...process.env,
                MONGODB_URI: testUri,
                SUPER_ADMIN_EMAIL: '',
                SUPER_ADMIN_PASSWORD: ''
              }
            }
          )
        ).rejects.toThrow();
      });

      it('fails seed script via CLI when MONGODB_URI is unreachable', async () => {
        const serverRoot = path.resolve(__dirname, '..');
        const seedScript = path.join(serverRoot, 'scripts', 'seed.js');

        await expect(
          execFileAsync(
            process.execPath,
            [seedScript],
            {
              cwd: serverRoot,
              env: {
                ...process.env,
                MONGODB_URI: 'mongodb://127.0.0.1:59999/unreachable_db',
                SUPER_ADMIN_EMAIL: 'admin@ourclub.org',
                SUPER_ADMIN_PASSWORD: 'InitialPassword123!'
              }
            }
          )
        ).rejects.toThrow();
      });
    });

    it('resetSuperAdmin resets password, sets mustChangePassword: true, clears lockout, and revokes tokens', async () => {
      await seedDatabase();

      const admin = await User.findOne({ email: 'admin@ourclub.org' });
      // Simulate failed attempts and lockout
      admin.failedLoginAttempts = 5;
      admin.lockoutUntil = new Date(Date.now() + 15 * 60000);
      admin.mustChangePassword = false;
      await admin.save();

      // Create dummy active refresh token
      await RefreshToken.create({
        userId: admin._id,
        tokenHash: 'sample_token_hash_value',
        expiresAt: new Date(Date.now() + 7 * 86400000)
      });

      // Execute emergency reset
      await resetSuperAdmin();

      const updatedAdmin = await User.findOne({ email: 'admin@ourclub.org' });
      expect(updatedAdmin.failedLoginAttempts).toBe(0);
      expect(updatedAdmin.lockoutUntil).toBeNull();
      expect(updatedAdmin.mustChangePassword).toBe(true);

      const remainingTokens = await RefreshToken.find({ userId: admin._id });
      expect(remainingTokens).toHaveLength(0);
    });
  });
});
