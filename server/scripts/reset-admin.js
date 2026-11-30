import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, RefreshToken } from '../src/models/index.js';
import { logger } from '../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

export const resetSuperAdmin = async () => {
  const adminEmail = process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim();
  const rawPassword = process.env.SUPER_ADMIN_PASSWORD;

  if (!adminEmail || !rawPassword) {
    throw new Error('Missing required environment variables: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured.');
  }

  logger.info('Locating Super Admin account...');
  const admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    throw new Error('Super Admin account was not found.');
  }

  // 1. Hash new temporary password
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(rawPassword, salt);

  // 2. Update credentials, clear lockouts, and require password change
  admin.passwordHash = passwordHash;
  admin.failedLoginAttempts = 0;
  admin.lockoutUntil = null;
  admin.isActive = true;
  admin.mustChangePassword = true;
  await admin.save();

  // 3. Revoke all active refresh token sessions for this user
  const revoked = await RefreshToken.deleteMany({ userId: admin._id });

  logger.info('--- Super Admin Reset Summary ---');
  logger.info('Super Admin password successfully reset.');
  logger.info('Account lockout cleared (failedLoginAttempts: 0, lockoutUntil: null).');
  logger.info('mustChangePassword set to true.');
  logger.info(`Active sessions revoked: ${revoked.deletedCount} refresh tokens deleted.`);
  logger.info('---------------------------------');
};

// Auto-run if executed directly via CLI
const isDirectExecution = process.argv[1]?.endsWith('reset-admin.js');
if (isDirectExecution) {
  const MONGODB_URI = process.env.MONGODB_URI;

  const runReset = async () => {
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
        logger.info('Connected to MongoDB for emergency admin reset.');
      } catch (connErr) {
        logger.error(`Unable to connect to MongoDB at ${MONGODB_URI}: ${connErr.message}`);
        process.exit(1);
      }

      await resetSuperAdmin();
      await mongoose.connection.close();
      logger.info('Database connection closed.');
      process.exit(0);
    } catch (err) {
      logger.error({ err: err.message }, 'Error executing emergency admin reset');
      process.exit(1);
    }
  };

  runReset();
}
