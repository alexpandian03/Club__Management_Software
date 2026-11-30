import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { findUserByEmail, findUserById } from '../repositories/userRepository.js';
import {
  createRefreshToken,
  findRefreshTokenByHash,
  deleteRefreshTokenByHash,
  deleteAllRefreshTokensForUser,
  recordRotatedRefreshToken,
  findRotatedRefreshTokenByHash,
  deleteRotatedRefreshTokenByHash
} from '../repositories/tokenRepository.js';
import {
  invalidateUnusedResetTokensForUser,
  createPasswordResetToken,
  findPasswordResetTokenByHash,
  markPasswordResetTokenUsedAtomically
} from '../repositories/passwordResetTokenRepository.js';
import { sendEmailNow } from '../../services/notificationService.js';
import { logger } from '../../utils/logger.js';
import { getAdminBaseUrl } from '../../utils/urlHelper.js';
import {
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
  getRefreshTokenExpiryDate,
  getRefreshRotationGraceSeconds,
  getUserAgentFamily
} from '../../utils/tokenHelper.js';

/**
 * Authenticates user credentials, enforces progressive 5-failure lockout,
 * generates access JWT and rotated refresh token.
 */
export const loginUser = async ({ email, password }) => {
  const genericError = new Error('Invalid email or password.');
  genericError.status = 401;
  genericError.code = 'UNAUTHORIZED';

  const user = await findUserByEmail(email, true);
  if (!user) {
    throw genericError;
  }

  // Check Account Lockout
  if (user.lockoutUntil && user.lockoutUntil > new Date()) {
    const error = new Error('Account is locked due to 5 consecutive failed login attempts. Try again in 15 minutes.');
    error.status = 423;
    error.code = 'ACCOUNT_LOCKED';
    throw error;
  }

  // Check Account Active Status
  if (!user.isActive) {
    const error = new Error('Account has been deactivated. Please contact an administrator.');
    error.status = 401;
    error.code = 'UNAUTHORIZED';
    throw error;
  }

  // Compare Password
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

    // Lock account for 15 minutes after 5 consecutive failures
    if (user.failedLoginAttempts >= 5) {
      user.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();

    throw genericError;
  }

  // Successful Login: Reset failed attempts and lockout
  user.failedLoginAttempts = 0;
  user.lockoutUntil = null;
  user.lastActiveAt = new Date();
  await user.save();

  // Create Refresh Token (64-byte random hex)
  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = getRefreshTokenExpiryDate();

  await createRefreshToken({
    userId: user._id,
    tokenHash,
    expiresAt
  });

  // Create Access JWT (payload: { userId } only)
  const accessToken = signAccessToken(user._id.toString());

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: {
      _id: user._id,
      email: user.email,
      role: user.roleId?.name || '',
      mustChangePassword: user.mustChangePassword
    }
  };
};

/**
 * Rotates refresh token: consumes old refresh token, verifies validity, and generates new pair.
 * Supports a bounded rotation grace window (REFRESH_ROTATION_GRACE_SECONDS) for same user-agent family
 * to prevent multi-tab / reload races without issuing another refresh token.
 * After the grace window (or from a different user-agent family), reuse revokes all user sessions.
 */
export const rotateRefreshToken = async (oldRawToken, { userAgent = '' } = {}) => {
  const unauthorizedError = new Error('Invalid or expired refresh token.');
  unauthorizedError.status = 401;
  unauthorizedError.code = 'UNAUTHORIZED';

  if (!oldRawToken) {
    throw unauthorizedError;
  }

  const oldHash = hashRefreshToken(oldRawToken);
  const graceSeconds = getRefreshRotationGraceSeconds();
  const uaFamily = getUserAgentFamily(userAgent);
  const now = new Date();

  const existingTokenDoc = await findRefreshTokenByHash(oldHash);

  if (!existingTokenDoc) {
    // Check if this hash was recently rotated
    const rotatedDoc = await findRotatedRefreshTokenByHash(oldHash);
    if (!rotatedDoc) {
      throw unauthorizedError;
    }

    const withinGraceWindow =
      graceSeconds > 0 &&
      now <= rotatedDoc.graceExpiresAt &&
      rotatedDoc.userAgentFamily === uaFamily;

    if (withinGraceWindow) {
      const user = await findUserById(rotatedDoc.userId);
      if (!user || !user.isActive) {
        await deleteAllRefreshTokensForUser(rotatedDoc.userId);
        throw unauthorizedError;
      }

      // Return a new access token WITHOUT issuing another refresh token
      return {
        accessToken: signAccessToken(rotatedDoc.userId.toString()),
        refreshToken: null
      };
    }

    // Outside grace window or different user-agent family -> treat as token reuse
    await deleteAllRefreshTokensForUser(rotatedDoc.userId);
    logger.warn(
      { event: 'REFRESH_TOKEN_REUSE_DETECTED', userId: String(rotatedDoc.userId) },
      'Detected reuse of rotated refresh token outside grace window; revoked all user sessions'
    );
    throw unauthorizedError;
  }

  // Check expiration
  if (existingTokenDoc.expiresAt < now) {
    await deleteRefreshTokenByHash(oldHash);
    throw unauthorizedError;
  }

  const userId = existingTokenDoc.userId;

  // Revoke the consumed refresh token (rotation always deletes the old hash from RefreshToken)
  await deleteRefreshTokenByHash(oldHash);

  // Verify user is still active
  const user = await findUserById(userId);
  if (!user || !user.isActive) {
    await deleteAllRefreshTokensForUser(userId);
    throw unauthorizedError;
  }

  // Record rotated hash for grace-window / reuse detection (never stores raw token)
  if (graceSeconds > 0) {
    await recordRotatedRefreshToken({
      userId,
      tokenHash: oldHash,
      userAgentFamily: uaFamily,
      graceExpiresAt: new Date(now.getTime() + graceSeconds * 1000),
      expiresAt: existingTokenDoc.expiresAt
    });
  } else {
    // Even when grace is 0, record with expired grace so any replay is detected as reuse & revokes sessions
    await recordRotatedRefreshToken({
      userId,
      tokenHash: oldHash,
      userAgentFamily: uaFamily,
      graceExpiresAt: new Date(now.getTime() - 1),
      expiresAt: existingTokenDoc.expiresAt
    });
  }

  // Issue new rotated refresh token
  const newRawRefreshToken = generateRefreshToken();
  const newHash = hashRefreshToken(newRawRefreshToken);
  const expiresAt = getRefreshTokenExpiryDate();

  await createRefreshToken({
    userId,
    tokenHash: newHash,
    expiresAt
  });

  const accessToken = signAccessToken(userId.toString());

  return {
    accessToken,
    refreshToken: newRawRefreshToken
  };
};

/**
 * Logs out user by revoking the current refresh token from database
 */
export const logoutUser = async (rawRefreshToken) => {
  if (rawRefreshToken) {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    await Promise.all([
      deleteRefreshTokenByHash(tokenHash),
      deleteRotatedRefreshTokenByHash(tokenHash)
    ]);
  }
};

/**
 * User self-service password change:
 * Verifies current password, updates password, clears mustChangePassword,
 * and revokes all active refresh token sessions.
 */
export const changePassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await findUserById(userId, true);
  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    const error = new Error('Current password is incorrect.');
    error.status = 400;
    error.code = 'VALIDATION_ERROR';
    throw error;
  }

  if (currentPassword === newPassword) {
    const error = new Error('New password cannot be identical to your current password.');
    error.status = 400;
    error.code = 'VALIDATION_ERROR';
    throw error;
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(newPassword, salt);

  user.passwordHash = passwordHash;
  user.mustChangePassword = false;
  await user.save();

  // Revoke all existing sessions
  await deleteAllRefreshTokensForUser(userId);

  // Issue new session tokens for the current device
  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = getRefreshTokenExpiryDate();

  await createRefreshToken({
    userId,
    tokenHash,
    expiresAt
  });

  const accessToken = signAccessToken(userId.toString());

  return {
    accessToken,
    refreshToken: rawRefreshToken
  };
};

/**
 * Super Admin password reset:
 * Updates target user password and revokes all active sessions for the target user.
 * Note: Reset users are not forced to change password (mustChangePassword = false).
 */
export const resetUserPassword = async ({ targetUserId, password, temporaryPassword, newPassword }) => {
  const user = await findUserById(targetUserId);
  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  const rawPassword = password || newPassword || temporaryPassword;
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(rawPassword, salt);

  user.passwordHash = passwordHash;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockoutUntil = null;
  await user.save();

  // Revoke all existing sessions for the target user
  await deleteAllRefreshTokensForUser(targetUserId);

  return true;
};

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Self-service forgot-password request:
 * Verifies an active admin account exists for the trimmed, case-insensitive email (404 if not),
 * generates a 30-minute single-use token, invalidates earlier unused tokens, and sends the reset email.
 * Throws 500 if email delivery fails.
 */
export const requestPasswordReset = async (email) => {
  const user = await findUserByEmail(email);

  if (!user || !user.isActive) {
    const notFoundErr = new Error('No admin account found with this email');
    notFoundErr.status = 404;
    notFoundErr.code = 'EMAIL_NOT_FOUND';
    throw notFoundErr;
  }

  // Invalidate any earlier unused reset tokens for this user
  await invalidateUnusedResetTokensForUser(user._id);

  // Generate 32-byte random hex token and store SHA-256 hash with server pepper
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashRefreshToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await createPasswordResetToken({
    userId: user._id,
    tokenHash,
    expiresAt
  });

  const clientUrl = getAdminBaseUrl();
  const resetUrlBase = `${clientUrl}/admin/reset-password`;
  const resetLink = `${resetUrlBase}?token=${rawToken}`;

  logger.info({ resetUrlBase }, 'Generated password reset URL');

  try {
    await sendEmailNow({
      type: 'PASSWORD_RESET',
      to: user.email,
      recipientUserId: user._id,
      recipientMemberId: user.memberId || null,
      templateData: {
        resetLink,
        expiresMinutes: 30
      }
    });
  } catch {
    await invalidateUnusedResetTokensForUser(user._id);
    const sendErr = new Error('Could not send email. Please try again.');
    sendErr.status = 500;
    sendErr.code = 'EMAIL_SEND_FAILED';
    throw sendErr;
  }

  return true;
};

/**
 * Validates a password reset token without consuming it (safe for StrictMode double-effects).
 * Logs validation outcome server-side without ever logging the raw token or hash.
 */
export const validateResetToken = async (token) => {
  const invalidTokenError = new Error('Reset link is invalid or has expired.');
  invalidTokenError.status = 400;
  invalidTokenError.code = 'INVALID_RESET_TOKEN';

  if (!token || typeof token !== 'string' || !token.trim()) {
    logger.warn({ tokenReceived: false, tokenFound: false, reason: 'missing_token' }, 'Reset token validation failed');
    throw invalidTokenError;
  }

  const tokenHash = hashRefreshToken(token.trim());
  const tokenDoc = await findPasswordResetTokenByHash(tokenHash);

  if (!tokenDoc) {
    logger.warn({ tokenReceived: true, tokenFound: false, reason: 'not_found' }, 'Reset token validation failed');
    throw invalidTokenError;
  }

  if (tokenDoc.usedAt) {
    logger.warn({ tokenReceived: true, tokenFound: true, reason: 'already_used' }, 'Reset token validation failed');
    throw invalidTokenError;
  }

  if (new Date(tokenDoc.expiresAt) <= new Date()) {
    logger.warn({ tokenReceived: true, tokenFound: true, reason: 'expired' }, 'Reset token validation failed');
    throw invalidTokenError;
  }

  const user = await findUserById(tokenDoc.userId, false);
  if (!user || !user.isActive) {
    logger.warn({ tokenReceived: true, tokenFound: true, reason: 'user_inactive' }, 'Reset token validation failed');
    throw invalidTokenError;
  }

  logger.info({ tokenReceived: true, tokenFound: true, reason: 'valid' }, 'Reset token validated');
  return { valid: true };
};

/**
 * Completes self-service password reset using a single-use token.
 * Marks token used atomically, updates password, clears lockouts,
 * revokes all refresh token sessions, and does NOT log the user in.
 */
export const resetPasswordWithToken = async ({ token, newPassword }) => {
  const invalidTokenError = new Error('Reset link is invalid or has expired.');
  invalidTokenError.status = 400;
  invalidTokenError.code = 'INVALID_RESET_TOKEN';

  if (!token || typeof token !== 'string' || !token.trim()) {
    logger.warn({ tokenReceived: false, tokenFound: false, reason: 'missing_token' }, 'Password reset rejected');
    throw invalidTokenError;
  }

  const tokenHash = hashRefreshToken(token.trim());
  const tokenDoc = await markPasswordResetTokenUsedAtomically(tokenHash);

  if (!tokenDoc) {
    const existingDoc = await findPasswordResetTokenByHash(tokenHash);
    const reason = !existingDoc
      ? 'not_found'
      : existingDoc.usedAt
      ? 'already_used'
      : 'expired';
    logger.warn({ tokenReceived: true, tokenFound: Boolean(existingDoc), reason }, 'Password reset rejected');
    throw invalidTokenError;
  }

  const user = await findUserById(tokenDoc.userId, true);
  if (!user || !user.isActive) {
    throw invalidTokenError;
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(newPassword, salt);

  user.passwordHash = passwordHash;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockoutUntil = null;
  await user.save();

  // Revoke all active refresh tokens across all devices
  await deleteAllRefreshTokensForUser(user._id);

  return true;
};
