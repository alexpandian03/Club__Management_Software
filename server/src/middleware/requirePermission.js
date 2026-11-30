import { getRolePermissions } from '../dal/services/roleService.js';

/**
 * RBAC Permission Middleware
 * Dynamically resolves permissions for the authenticated user's role from the in-memory cache.
 * Supports wildcard '*' granting full system access.
 */
export const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required.'
          }
        });
      }

      const roleId = req.user.roleId?._id || req.user.roleId;
      if (!roleId) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'No role assigned to user.'
          }
        });
      }

      const permissions = await getRolePermissions(roleId);

      // Wildcard grants all permissions
      if (permissions.includes('*') || permissions.includes(permission)) {
        return next();
      }

      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Forbidden: Requires "${permission}" permission.`
        }
      });
    } catch (err) {
      next(err);
    }
  };
};

/**
 * RBAC Permission Middleware (Any)
 * Allows access if the user has AT LEAST ONE of the specified permissions (or wildcard '*').
 */
export const requireAnyPermission = (...permissions) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required.'
          }
        });
      }

      const roleId = req.user.roleId?._id || req.user.roleId;
      if (!roleId) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'No role assigned to user.'
          }
        });
      }

      const userPermissions = await getRolePermissions(roleId);

      // Wildcard grants all permissions
      if (
        userPermissions.includes('*') ||
        permissions.some((p) => userPermissions.includes(p))
      ) {
        return next();
      }

      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Forbidden: Requires one of [${permissions.join(', ')}] permissions.`
        }
      });
    } catch (err) {
      next(err);
    }
  };
};
