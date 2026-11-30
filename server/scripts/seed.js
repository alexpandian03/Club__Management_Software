import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Role, ClubSettings, User, Meeting } from '../src/models/index.js';
import { logger } from '../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  dotenv.config();
}

export const SEEDED_ROLES = [
  {
    name: 'Super Admin',
    description: 'System-level administrator with full access to all resources and configurations.',
    permissions: ['*'],
    isSystemRole: true
  },
  {
    name: 'Club Admin',
    description: 'Club executive managing members, meetings, projects, website content, and reading settings.',
    permissions: [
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
    ],
    isSystemRole: true
  },
  {
    name: 'Accounts Manager',
    description: 'Treasurer managing subscriptions, dues, payments, reversals, and financial ledgers.',
    permissions: [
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
    ],
    isSystemRole: true
  },
  {
    name: 'Project Manager',
    description: 'Committee chairman managing civic initiatives, volunteer impact, and project expenses.',
    permissions: [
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
    ],
    isSystemRole: true
  },
  {
    name: 'Content Manager',
    description: 'Webmaster managing dynamic custom pages, news articles, and viewing incoming inquiries.',
    permissions: [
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
    ],
    isSystemRole: true
  }
];

export const seedDatabase = async (options = {}) => {
  const syncRoles = Boolean(options.syncRoles || process.argv.includes('--sync-roles'));
  logger.info('--- Commencing Database Seeding ---');

  // 1. Seed Roles: create only when missing; update only if --sync-roles is explicitly passed
  for (const roleData of SEEDED_ROLES) {
    const existingRole = await Role.findOne({ name: roleData.name });
    if (!existingRole) {
      await Role.create(roleData);
      logger.info(`Seeded Role: ${roleData.name}`);
    } else if (syncRoles && roleData.name !== 'Super Admin') {
      existingRole.permissions = roleData.permissions;
      existingRole.description = roleData.description;
      await existingRole.save();
      logger.info(`Synced Role: ${roleData.name}`);
    } else {
      logger.info(`Role ${roleData.name} already exists. Skipping.`);
    }
  }

  // 2. Seed ClubSettings Singleton (Idempotent: create if missing using exact database field names and placeholders)
  const existingSettings = await ClubSettings.findOne();
  if (!existingSettings) {
    await ClubSettings.create({
      clubName: 'CHANGE ME CLUB NAME',
      logoUrl: '',
      email: 'admin@changeme.org',
      phone: '',
      address: 'CHANGE ME ADDRESS',
      contactPerson: '',
      officeInfo: '',
      websiteUrl: '',
      socialLinks: {
        facebook: '',
        instagram: '',
        linkedin: '',
        youtube: '',
        twitter: ''
      },
      googleMapsUrl: '',
      fiscalYearStartMonth: 1
    });
    logger.info('Seeded default ClubSettings singleton document.');
  } else {
    logger.info('ClubSettings singleton already exists. Skipping creation.');
  }

  // 3. Seed First Super Admin User (Idempotent: create if missing, no hardcoded fallbacks)
  const adminEmail = process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim();
  const rawPassword = process.env.SUPER_ADMIN_PASSWORD;

  if (!adminEmail || !rawPassword) {
    throw new Error('Missing required environment variables: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured.');
  }

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const superAdminRole = await Role.findOne({ name: 'Super Admin' });
    if (!superAdminRole) {
      throw new Error('Super Admin role must exist before creating Super Admin user.');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(rawPassword, salt);

    await User.create({
      email: adminEmail,
      passwordHash,
      roleId: superAdminRole._id,
      isActive: true,
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockoutUntil: null
    });

    logger.info('Seeded initial Super Admin account (mustChangePassword = true).');
  } else {
    logger.info('Super Admin account already exists. Skipping creation.');
  }

  // 4. Migrate any legacy meetingType values (e.g. 'General Body' -> 'AGM')
  const migrated = await Meeting.updateMany({ meetingType: 'General Body' }, { $set: { meetingType: 'AGM' } });
  if (migrated.modifiedCount > 0) {
    logger.info(`Migrated ${migrated.modifiedCount} legacy 'General Body' meetings to 'AGM'.`);
  }

  logger.info('--- Database Seeding Complete ---');
};

// Auto-run if executed directly via CLI
const isDirectExecution = process.argv[1]?.endsWith('seed.js');
if (isDirectExecution) {
  const MONGODB_URI = process.env.MONGODB_URI;

  const runSeed = async () => {
    if (!MONGODB_URI) {
      logger.error('MONGODB_URI environment variable is missing.');
      process.exit(1);
    }

    const adminEmail = process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim();
    const rawPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (!adminEmail || !rawPassword) {
      logger.error('Missing required environment variables: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured.');
      process.exit(1);
    }

    try {
      try {
        await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
        logger.info('Connected to MongoDB for seeding.');
      } catch (connErr) {
        logger.error(`Unable to connect to MongoDB at ${MONGODB_URI}: ${connErr.message}`);
        process.exit(1);
      }

      await seedDatabase();
      await mongoose.connection.close();
      logger.info('Database connection closed.');
      process.exit(0);
    } catch (err) {
      logger.error({ err: err.message }, 'Error executing seed script');
      process.exit(1);
    }
  };

  runSeed();
}
