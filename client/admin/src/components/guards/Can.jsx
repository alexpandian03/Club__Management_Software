import React from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * UI convenience component to conditionally render action buttons, tabs, or links.
 * Server is the authoritative enforcement boundary; this is purely for UI ergonomics.
 */
export const Can = ({ permission, I, fallback = null, children }) => {
  const { hasPermission, hasAnyPermission } = useAuth();
  const target = permission || I;

  const isAllowed = Array.isArray(target)
    ? hasAnyPermission(target)
    : hasPermission(target);

  return isAllowed ? <>{children}</> : fallback;
};

export default Can;
