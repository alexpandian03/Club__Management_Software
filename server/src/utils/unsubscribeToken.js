import crypto from 'crypto';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const getPepper = () => {
  const pepper = process.env.REFRESH_TOKEN_PEPPER;
  if (!pepper) {
    throw new Error('REFRESH_TOKEN_PEPPER is required for signed unsubscribe tokens');
  }
  return pepper;
};

/**
 * Generates an HMAC-SHA256 signed one-click unsubscribe token for a member.
 */
export const createUnsubscribeToken = (memberId) => {
  const idStr = String(memberId || '').trim();
  if (!OBJECT_ID_REGEX.test(idStr)) {
    throw new Error('Valid memberId is required to create unsubscribe token');
  }

  const payload = Buffer.from(`${idStr}:${Date.now()}`, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getPepper())
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
};

/**
 * Verifies an HMAC-SHA256 signed unsubscribe token using constant-time comparison.
 * Returns { memberId } if valid, or null if tampered/malformed.
 */
export const verifyUnsubscribeToken = (token) => {
  if (!token || typeof token !== 'string') return null;

  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getPepper())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  const decoded = Buffer.from(payload, 'base64url').toString('utf8');
  const [memberId] = decoded.split(':');
  if (!OBJECT_ID_REGEX.test(memberId || '')) {
    return null;
  }

  return { memberId };
};
