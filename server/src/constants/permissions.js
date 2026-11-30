/**
 * Centralized RBAC Permission Catalog
 * Single Source of Truth: docs/PRD.md Section 5.1 & docs/API.md
 */
export const PERMISSION_CATALOG = Object.freeze([
  'settings:read',
  'settings:update',
  'users:read',
  'users:manage',
  'roles:read',
  'members:read',
  'members:manage',
  'members:export',
  'subscriptions:read',
  'subscriptions:manage',
  'payments:read',
  'payments:create',
  'payments:reverse',
  'accounts:read',
  'accounts:manage',
  'project_expense_create',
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

export const SYSTEM_WILDCARD_PERMISSION = '*';

export const isValidPermission = (permission) => {
  return permission === SYSTEM_WILDCARD_PERMISSION || PERMISSION_CATALOG.includes(permission);
};
