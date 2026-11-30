import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const DEFAULT_ACCESS_TOKEN_EXPIRY = '15m';
const PRODUCTION_MIN_ACCESS_TTL_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TOKEN_TTL_DAYS = 30;
const MAX_REFRESH_TOKEN_TTL_DAYS = 90;
const DEFAULT_REFRESH_ROTATION_GRACE_SECONDS = 10;
const MAX_REFRESH_ROTATION_GRACE_SECONDS = 30;

export const getAccessTokenExpiry = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const rawSeconds = process.env.ACCESS_TOKEN_TTL_SECONDS;

  if (rawSeconds !== undefined && String(rawSeconds).trim() !== '') {
    const sec = Number(rawSeconds);
    if (!Number.isFinite(sec) || sec <= 0) {
      throw new Error('ACCESS_TOKEN_TTL_SECONDS must be a positive number.');
    }
    if (isProd && sec < PRODUCTION_MIN_ACCESS_TTL_SECONDS) {
      throw new Error('ACCESS_TOKEN_TTL_SECONDS cannot be below 15 minutes (900s) in production.');
    }
    if (isProd) {
      return DEFAULT_ACCESS_TOKEN_EXPIRY;
    }
    return Math.floor(sec);
  }

  return DEFAULT_ACCESS_TOKEN_EXPIRY;
};

export const getRefreshTokenTtlMs = () => {
  const parsed = Number(process.env.REFRESH_TOKEN_TTL_DAYS);
  const days =
    Number.isFinite(parsed) && parsed >= 1 && parsed <= MAX_REFRESH_TOKEN_TTL_DAYS
      ? parsed
      : DEFAULT_REFRESH_TOKEN_TTL_DAYS;
  return days * 24 * 60 * 60 * 1000;
};

export const getRefreshRotationGraceSeconds = () => {
  const raw = process.env.REFRESH_ROTATION_GRACE_SECONDS;
  if (raw === undefined || String(raw).trim() === '') {
    return DEFAULT_REFRESH_ROTATION_GRACE_SECONDS;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_REFRESH_ROTATION_GRACE_SECONDS;
  }
  return Math.min(MAX_REFRESH_ROTATION_GRACE_SECONDS, Math.floor(parsed));
};

export const getUserAgentFamily = (userAgent = '') => {
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return 'unknown';
  if (ua.includes('edg/')) return 'edge';
  if (ua.includes('opr/') || ua.includes('opera')) return 'opera';
  if (ua.includes('chrome/') || ua.includes('crios/')) return 'chrome';
  if (ua.includes('firefox/') || ua.includes('fxios/')) return 'firefox';
  if (ua.includes('safari/')) return 'safari';
  if (ua.includes('node') || ua.includes('superagent')) return 'node';
  return 'other';
};

/**
 * Generates a cryptographically secure 64-byte random hex refresh token string
 */
export const generateRefreshToken = () => {
  return crypto.randomBytes(64).toString('hex');
};

/**
 * Hashes a refresh token using SHA-256 combined with the server pepper
 */
export const hashRefreshToken = (token) => {
  const pepper = process.env.REFRESH_TOKEN_PEPPER || 'default_refresh_token_pepper_32_chars_local';
  return crypto.createHash('sha256').update(token + pepper).digest('hex');
};

/**
 * Signs an access JWT containing ONLY { userId } in its payload
 */
export const signAccessToken = (userId) => {
  const secret = process.env.JWT_ACCESS_SECRET || 'default_jwt_access_secret_min_32_chars_dev';
  return jwt.sign({ userId }, secret, { expiresIn: getAccessTokenExpiry() });
};

/**
 * Verifies an access JWT and returns decoded payload { userId }
 */
export const verifyAccessToken = (token) => {
  const secret = process.env.JWT_ACCESS_SECRET || 'default_jwt_access_secret_min_32_chars_dev';
  return jwt.verify(token, secret);
};

/**
 * Returns standard cookie configuration for HttpOnly refresh token
 */
export const getRefreshTokenCookieOptions = () => {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: getRefreshTokenTtlMs()
  };
};

export const getClearCookieOptions = () => {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth'
  };
};

export const getRefreshTokenExpiryDate = () => {
  return new Date(Date.now() + getRefreshTokenTtlMs());
};
