import { findRoleById, listRoles, updateRoleById } from '../repositories/roleRepository.js';

// In-memory cache for role permissions: { [roleId]: { permissions: string[], expiry: number } }
const rolePermissionsCache = new Map();
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

/**
 * Retrieves permissions for a role, using an in-memory cache with 60s TTL
 */
export const getRolePermissions = async (roleId) => {
  const roleIdStr = roleId.toString();
  const now = Date.now();
  const cached = rolePermissionsCache.get(roleIdStr);

  if (cached && now < cached.expiry) {
    return cached.permissions;
  }

  const role = await findRoleById(roleId);
  const permissions = role?.permissions || [];

  rolePermissionsCache.set(roleIdStr, {
    permissions,
    expiry: now + CACHE_TTL_MS
  });

  return permissions;
};

/**
 * Invalidates the in-memory cache for a specific role or all roles
 */
export const invalidateRoleCache = (roleId = null) => {
  if (roleId) {
    rolePermissionsCache.delete(roleId.toString());
  } else {
    rolePermissionsCache.clear();
  }
};

/**
 * Lists all system roles
 */
export const getAllRoles = async () => {
  return listRoles();
};

/**
 * Updates permissions for a non-system immutable role
 */
export const updateRolePermissions = async (roleId, permissions) => {
  const role = await findRoleById(roleId);
  if (!role) {
    const error = new Error('Role not found.');
    error.status = 404;
    error.code = 'NOT_FOUND';
    throw error;
  }

  // Super Admin role permissions are strictly immutable
  if (role.name === 'Super Admin') {
    const error = new Error('Super Admin role permissions are immutable and cannot be modified.');
    error.status = 422;
    error.code = 'IMMUTABLE_ROLE';
    throw error;
  }

  const updatedRole = await updateRoleById(roleId, { permissions });

  // Invalidate cache immediately so changes take effect on the next request without re-login
  invalidateRoleCache(roleId);

  return updatedRole;
};
