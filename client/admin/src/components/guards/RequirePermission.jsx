import React from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import ForbiddenPage from '../../pages/ForbiddenPage.jsx';

/**
 * Route guard that validates required permissions before rendering child routes.
 * If unauthorized, renders a dedicated 403 Forbidden screen (never a blank screen).
 * Supports single permission string or array of permissions (OR logic).
 */
export const RequirePermission = ({ permission, children }) => {
  const { hasPermission, hasAnyPermission } = useAuth();

  const isAllowed = Array.isArray(permission)
    ? hasAnyPermission(permission)
    : hasPermission(permission);

  if (!isAllowed) {
    return <ForbiddenPage requiredPermission={Array.isArray(permission) ? permission.join(' or ') : permission} />;
  }

  return children ? children : <Outlet />;
};

export default RequirePermission;
