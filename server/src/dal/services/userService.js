import bcrypt from 'bcryptjs';
import {
  findUserById,
  findUserByEmail,
  createUser,
  updateUserById,
  listUsers,
  countActiveSuperAdmins
} from '../repositories/userRepository.js';
import { findRoleById, findRoleByName } from '../repositories/roleRepository.js';
import { deleteAllRefreshTokensForUser } from '../repositories/tokenRepository.js';
import { invalidateCacheByTag } from '../../utils/publicCache.js';
import { escapeRegex } from '../../utils/regexHelper.js';

/**
 * Lists administrative users with pagination
 */
export const getUsers = async (query = {}) => {
  const page = parseInt(query.page, 10) || 1;
  const limit = parseInt(query.limit, 10) || 25;
  const filter = {};

  if (query.roleId) {
    filter.roleId = query.roleId;
  }
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true' || query.isActive === true;
  }
  if (query.search) {
    const escaped = escapeRegex(query.search.trim());
    filter.email = { $regex: escaped, $options: 'i' };
  }

  return listUsers(filter, { page, limit });
};

/**
 * Retrieves a single user profile by ID
 */
export const getUserProfile = async (id) => {
  const user = await findUserById(id);
  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }
  return user;
};

/**
 * Provisions a new administrative user.
 * Note: Admin-created users do not have forced password change (mustChangePassword = false).
 */
export const createAdminUser = async ({ email, password, roleId, memberId }) => {
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    const error = new Error('A user with this email address already exists.');
    error.status = 409;
    error.code = 'CONFLICT';
    throw error;
  }

  const role = await findRoleById(roleId);
  if (!role) {
    const error = new Error('Specified role does not exist.');
    error.status = 400;
    error.code = 'VALIDATION_ERROR';
    throw error;
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const newUser = await createUser({
    email: normalizedEmail,
    passwordHash,
    roleId,
    memberId: memberId || null,
    isActive: true,
    mustChangePassword: false,
    failedLoginAttempts: 0,
    lockoutUntil: null
  });

  invalidateCacheByTag('news');

  return {
    _id: newUser._id,
    email: newUser.email,
    roleId: newUser.roleId,
    memberId: newUser.memberId,
    isActive: newUser.isActive,
    mustChangePassword: newUser.mustChangePassword
  };
};

/**
 * Updates user role or active status, enforcing the Last Super Admin Invariant
 */
export const updateAdminUser = async (id, updateData) => {
  const user = await findUserById(id);
  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  const superAdminRole = await findRoleByName('Super Admin');
  const isSuperAdmin = user.roleId && superAdminRole && user.roleId._id.toString() === superAdminRole._id.toString();

  // Last Super Admin Guard:
  // Cannot deactivate or demote if this is the last active Super Admin
  const isDemoting = updateData.roleId && updateData.roleId.toString() !== superAdminRole._id.toString();
  const isDeactivating = updateData.isActive === false && user.isActive === true;

  if (isSuperAdmin && (isDemoting || isDeactivating)) {
    const activeCount = await countActiveSuperAdmins(superAdminRole._id);
    if (activeCount <= 1) {
      const error = new Error('Cannot deactivate or demote the last active Super Admin.');
      error.status = 422;
      error.code = 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN';
      throw error;
    }
  }

  // Validate new roleId if provided
  if (updateData.roleId) {
    const roleExists = await findRoleById(updateData.roleId);
    if (!roleExists) {
      const error = new Error('Specified role does not exist.');
      error.status = 400;
      error.code = 'VALIDATION_ERROR';
      throw error;
    }
  }

  const updated = await updateUserById(id, updateData);

  // If user is being deactivated, revoke all their active refresh tokens immediately
  if (updateData.isActive === false) {
    await deleteAllRefreshTokensForUser(id);
  }

  invalidateCacheByTag('news');

  return updated;
};

/**
 * Clears lockout counters and unlocks an administrative account
 */
export const unlockUserAccount = async (id) => {
  const user = await findUserById(id);
  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  user.failedLoginAttempts = 0;
  user.lockoutUntil = null;
  await user.save();

  return true;
};
