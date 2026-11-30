/**
 * Frontend Permission Catalog & Wildcard
 * Matches server/src/constants/permissions.js exactly.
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
