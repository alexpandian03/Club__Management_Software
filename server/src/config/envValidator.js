import { logger } from '../utils/logger.js';

const INSECURE_JWT_SECRETS = new Set([
  'default_jwt_access_secret_min_32_chars_dev',
  'your_super_secret_jwt_access_key_min_32_chars'
]);

const INSECURE_PEPPERS = new Set([
  'default_refresh_token_pepper_32_chars_local',
  'your_super_secret_refresh_token_pepper_32_chars'
]);

/**
 * Validates critical environment configuration at startup.
 * Enforces production invariants:
 *  - High-entropy cryptographic secrets for JWT and Pepper (min 32 chars)
 *  - No default placeholder secrets in production
 *  - Presence of database URI and Cloudinary credentials
 *
 * @param {object} options
 * @param {boolean} [options.isProduction] - Override environment mode for testing
 * @returns {boolean} True if validation passes
 * @throws {Error} If critical security configuration invariants are violated
 */
export const validateEnvSecurity = ({ isProduction = process.env.NODE_ENV === 'production' } = {}) => {
  const errors = [];

  const jwtSecret = process.env.JWT_ACCESS_SECRET || '';
  const pepper = process.env.REFRESH_TOKEN_PEPPER || '';
  const mongoUri = process.env.MONGODB_URI || '';

  if (isProduction) {
    if (!jwtSecret || jwtSecret.length < 32 || INSECURE_JWT_SECRETS.has(jwtSecret)) {
      errors.push('CRITICAL: JWT_ACCESS_SECRET must be set to a cryptographically random secret of at least 32 characters in production (cannot use placeholder defaults).');
    }

    if (!pepper || pepper.length < 32 || INSECURE_PEPPERS.has(pepper)) {
      errors.push('CRITICAL: REFRESH_TOKEN_PEPPER must be set to a cryptographically random pepper of at least 32 characters in production (cannot use placeholder defaults).');
    }

    if (!mongoUri) {
      errors.push('CRITICAL: MONGODB_URI must be configured in production.');
    }

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      errors.push('CRITICAL: Complete Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are required in production.');
    }

    const adminUrl = (process.env.ADMIN_URL || process.env.CLIENT_URL || '').trim();
    const websiteUrl = (process.env.WEBSITE_URL || '').trim();
    const isLocalUrl = (u) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(u);

    if (!adminUrl || isLocalUrl(adminUrl)) {
      errors.push('CRITICAL: ADMIN_URL must be set to your production domain (not localhost) when NODE_ENV=production.');
    }
    if (!websiteUrl || isLocalUrl(websiteUrl)) {
      errors.push('CRITICAL: WEBSITE_URL must be set to your production domain (not localhost) when NODE_ENV=production.');
    }
  } else {
    // Development / test diagnostics
    const mailMode = process.env.MAIL_MODE?.trim().toLowerCase();
    if (mailMode === 'live') {
      errors.push('CRITICAL: MAIL_MODE=live is forbidden when NODE_ENV is not "production". Use MAIL_MODE=test with MAIL_TEST_REDIRECT.');
    }
    if (!jwtSecret || jwtSecret.length < 32 || INSECURE_JWT_SECRETS.has(jwtSecret)) {
      logger.warn('SECURITY NOTICE: Running with development JWT secret. Ensure strong secrets are configured in production.');
    }
    if (!pepper || pepper.length < 32 || INSECURE_PEPPERS.has(pepper)) {
      logger.warn('SECURITY NOTICE: Running with development refresh token pepper. Ensure strong pepper is configured in production.');
    }
  }

  if (errors.length > 0) {
    for (const err of errors) {
      logger.fatal(err);
    }
    throw new Error(`Startup environment security validation failed:\n- ${errors.join('\n- ')}`);
  }

  return true;
};
