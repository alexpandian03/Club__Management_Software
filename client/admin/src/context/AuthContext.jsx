import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import api, {
  setAccessToken,
  clearAccessToken,
  getAccessToken,
  registerAuthEventHandlers,
  refreshAccessToken,
  broadcastAuthEvent
} from '../services/api.js';
import { SYSTEM_WILDCARD_PERMISSION } from '../constants/permissions.js';

export const AuthContext = createContext(null);

// Module-level promise so React StrictMode double-mount sends only one startup refresh
let startupRestorePromise = null;

/**
 * Single source of truth for parsing authentication and session responses.
 * Used by login, silent refresh, change-password, and GET /auth/me.
 *
 * Real server response shapes per docs/API.md:
 * - GET /auth/me:
 *   { success: true, data: { user: { _id, email, role, permissions, mustChangePassword } } }
 * - POST /auth/login:
 *   { success: true, data: { accessToken, user: { _id, email, role, mustChangePassword } } }
 * - POST /auth/refresh:
 *   { success: true, data: { accessToken } }
 * - POST /auth/change-password:
 *   { success: true, message, data: { accessToken } }
 *
 * @param {Object} responseOrData - Axios response object, API body, or inner payload
 * @param {Object|null} existingUser - Currently active user state (to protect against overwriting)
 * @param {Object} options - { requireFullProfile: boolean }
 * @returns {Object} { isValid, error, accessToken, user, role, permissions, mustChangePassword }
 */
export const parseSessionUser = (responseOrData, existingUser = null, options = {}) => {
  const { requireFullProfile = false } = options;

  if (!responseOrData || typeof responseOrData !== 'object') {
    return {
      isValid: false,
      error: 'Invalid or missing authentication response data.',
      accessToken: null,
      user: null,
      role: null,
      permissions: [],
      mustChangePassword: false
    };
  }

  // Unwrap Axios response envelope ({ data: ... }) vs raw payload
  let payload = responseOrData;
  if (payload.data !== undefined && typeof payload.data === 'object' && payload.data !== null) {
    payload = payload.data.data !== undefined ? payload.data.data : payload.data;
  }

  // Extract accessToken if present
  const accessToken =
    responseOrData?.data?.data?.accessToken ||
    responseOrData?.data?.accessToken ||
    responseOrData?.accessToken ||
    payload?.accessToken ||
    null;

  // Extract raw user object:
  // Server sends: data: { user: { _id, email, role, permissions, mustChangePassword } }
  let rawUser = null;
  if (payload && typeof payload === 'object') {
    if (payload.user && typeof payload.user === 'object') {
      rawUser = payload.user;
    } else if (payload._id || payload.email || payload.role) {
      rawUser = payload;
    }
  }

  // If no user found in current payload, fallback to existingUser if available
  if (!rawUser && existingUser) {
    rawUser = existingUser;
  }

  if (!rawUser) {
    if (requireFullProfile) {
      return {
        isValid: false,
        error: 'Administrative user profile missing from session response.',
        accessToken,
        user: null,
        role: null,
        permissions: [],
        mustChangePassword: false
      };
    }
    return {
      isValid: true,
      error: null,
      accessToken,
      user: null,
      role: null,
      permissions: [],
      mustChangePassword: false
    };
  }

  // Extract role
  let roleName = '';
  if (typeof rawUser.role === 'string') {
    roleName = rawUser.role.trim();
  } else if (rawUser.role && typeof rawUser.role === 'object' && typeof rawUser.role.name === 'string') {
    roleName = rawUser.role.name.trim();
  } else if (rawUser.roleId && typeof rawUser.roleId === 'object' && typeof rawUser.roleId.name === 'string') {
    roleName = rawUser.roleId.name.trim();
  }

  // Extract permissions
  // Invariant: A login response does NOT include permissions. Never let a response without permissions overwrite existing ones.
  let permissions = null;
  if (Array.isArray(rawUser.permissions)) {
    permissions = [...rawUser.permissions];
  } else if (Array.isArray(existingUser?.permissions)) {
    permissions = [...existingUser.permissions];
  }

  const mustChangePassword = Boolean(rawUser.mustChangePassword);

  // Validate session requirements per Task 12E:
  // "if the role is missing, show an error state, not a made-up role name.
  // If permissions are missing or not an array, treat it as a failed session load with a clear error and a retry, not as 'no permissions'."
  if (requireFullProfile) {
    if (!roleName) {
      return {
        isValid: false,
        error: 'Assigned administrative role is missing from session. Contact an administrator.',
        accessToken,
        user: null,
        role: null,
        permissions: [],
        mustChangePassword
      };
    }

    if (!permissions || !Array.isArray(permissions)) {
      return {
        isValid: false,
        error: 'Permissions matrix is missing or invalid from session. Please retry.',
        accessToken,
        user: null,
        role: null,
        permissions: [],
        mustChangePassword
      };
    }
  }

  const normalizedUser = {
    _id: rawUser._id || existingUser?._id || '',
    email: rawUser.email || existingUser?.email || '',
    role: roleName,
    permissions: permissions || [],
    mustChangePassword
  };

  const roleObj = roleName ? { name: roleName } : null;

  return {
    isValid: true,
    error: null,
    accessToken,
    user: normalizedUser,
    role: roleObj,
    permissions: normalizedUser.permissions,
    mustChangePassword
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  /**
   * Evaluates if current user holds a specific permission.
   * Wildcard '*' grants all permissions.
   */
  const hasPermission = useCallback((permission) => {
    if (!permission) return true;
    if (permissions.includes(SYSTEM_WILDCARD_PERMISSION)) return true;
    return permissions.includes(permission);
  }, [permissions]);

  const hasAnyPermission = useCallback((permList = []) => {
    if (!permList || permList.length === 0) return true;
    if (permissions.includes(SYSTEM_WILDCARD_PERMISSION)) return true;
    return permList.some((p) => permissions.includes(p));
  }, [permissions]);

  const hasAllPermissions = useCallback((permList = []) => {
    if (!permList || permList.length === 0) return true;
    if (permissions.includes(SYSTEM_WILDCARD_PERMISSION)) return true;
    return permList.every((p) => permissions.includes(p));
  }, [permissions]);

  /**
   * Applies normalized authentication state from parseSessionUser
   */
  const applyAuthState = useCallback((parsedState) => {
    if (parsedState.accessToken) {
      setAccessToken(parsedState.accessToken);
    }
    setUser(parsedState.user);
    setRole(parsedState.role);
    setPermissions(parsedState.permissions || []);
    setMustChangePassword(Boolean(parsedState.mustChangePassword));
    setSessionError(null);
  }, []);

  /**
   * Cleans up local session state and invalidates TanStack Query cache
   */
  const resetAuthState = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setRole(null);
    setPermissions([]);
    setMustChangePassword(false);
    setSessionError(null);
    queryClient.clear();
  }, [queryClient]);

  /**
   * Loads full user session from GET /auth/me
   */
  const loadFullUserProfile = useCallback(async (existingUserData = null) => {
    const meRes = await api.get('/auth/me');
    const parsed = parseSessionUser(meRes, existingUserData, { requireFullProfile: true });
    if (!parsed.isValid) {
      setSessionError(parsed.error);
      throw new Error(parsed.error);
    }
    applyAuthState(parsed);
    return parsed.user;
  }, [applyAuthState]);

  /**
   * Login handler:
   * 1. Calls POST /auth/login
   * 2. Extracts token and parses login user
   * 3. Always loads full user with GET /auth/me before returning/rendering protected routes
   */
  const login = useCallback(async (email, password) => {
    setIsLoading(true);
    setSessionError(null);
    try {
      const res = await api.post('/auth/login', { email, password });
      const parsedLogin = parseSessionUser(res, user);

      if (parsedLogin.accessToken) {
        setAccessToken(parsedLogin.accessToken);
      }

      // Always load the full user with GET /auth/me before rendering protected routes
      const fullUser = await loadFullUserProfile(parsedLogin.user);
      return fullUser;
    } catch (err) {
      setIsLoading(false);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [user, loadFullUserProfile]);

  /**
   * Logout handler
   */
  const logout = useCallback(async (isSessionExpired = false) => {
    broadcastAuthEvent({ type: isSessionExpired ? 'SESSION_EXPIRED' : 'LOGOUT' });
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network/server errors during logout
    } finally {
      resetAuthState();
      const fromState =
        isSessionExpired && location.pathname !== '/admin/login'
          ? { sessionExpired: true, from: location }
          : isSessionExpired
          ? { sessionExpired: true }
          : undefined;
      navigate('/admin/login', {
        replace: true,
        state: fromState
      });
    }
  }, [resetAuthState, navigate, location]);

  /**
   * Handles password change completion:
   * 1. Updates access token if response provides one
   * 2. Reloads full user profile from GET /auth/me to reflect mustChangePassword = false
   */
  const completePasswordChange = useCallback(async (changePasswordRes = null) => {
    setIsLoading(true);
    try {
      if (changePasswordRes) {
        const parsed = parseSessionUser(changePasswordRes, user);
        if (parsed.accessToken) {
          setAccessToken(parsed.accessToken);
        }
      }
      await loadFullUserProfile(user);
    } catch {
      // Fallback: clear flag locally if network hiccup
      setMustChangePassword(false);
      setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
    } finally {
      setIsLoading(false);
    }
  }, [user, loadFullUserProfile]);

  /**
   * Retries session loading when in an error state
   */
  const retrySession = useCallback(async () => {
    setSessionError(null);
    setIsLoading(true);
    try {
      await loadFullUserProfile(user);
    } catch {
      try {
        const refreshRes = await api.post('/auth/refresh');
        const parsedRefresh = parseSessionUser(refreshRes);
        if (parsedRefresh.accessToken) {
          setAccessToken(parsedRefresh.accessToken);
          await loadFullUserProfile(user);
        } else {
          resetAuthState();
        }
      } catch {
        resetAuthState();
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, loadFullUserProfile, resetAuthState]);

  /**
   * App startup: Silent refresh to restore session if HttpOnly cookie exists
   * Followed by GET /auth/me to load full permissions
   */
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        if (!startupRestorePromise) {
          startupRestorePromise = (async () => {
            const newAccessToken = await refreshAccessToken();
            if (!newAccessToken) return null;
            const meRes = await api.get('/auth/me');
            return { newAccessToken, meRes };
          })().finally(() => {
            startupRestorePromise = null;
          });
        }

        const result = await startupRestorePromise;
        if (result?.newAccessToken && isMounted) {
          const parsedMe = parseSessionUser(result.meRes, null, { requireFullProfile: true });
          if (!parsedMe.isValid) {
            setSessionError(parsedMe.error);
            return;
          }
          applyAuthState({ ...parsedMe, accessToken: result.newAccessToken });
        }
      } catch {
        // No valid session cookie found; user remains unauthenticated
        if (isMounted) {
          resetAuthState();
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [applyAuthState, resetAuthState]);

  // Register API interceptor event handlers separately so route changes don't re-run startup refresh
  useEffect(() => {
    let isRedirecting = false;
    registerAuthEventHandlers({
      onSessionExpired: () => {
        if (isRedirecting) return;
        isRedirecting = true;
        resetAuthState();
        if (location.pathname !== '/admin/login') {
          navigate('/admin/login', {
            replace: true,
            state: { sessionExpired: true, from: location }
          });
        }
      },
      onPasswordChangeRequired: () => {
        setMustChangePassword(true);
        if (location.pathname !== '/admin/change-password') {
          navigate('/admin/change-password', { replace: true });
        }
      },
      onLogoutSync: (isSessionExpired) => {
        if (isRedirecting) return;
        isRedirecting = true;
        resetAuthState();
        if (location.pathname !== '/admin/login') {
          navigate('/admin/login', {
            replace: true,
            state: isSessionExpired
              ? { sessionExpired: true, from: location }
              : undefined
          });
        }
      }
    });
  }, [resetAuthState, navigate, location]);

  const value = {
    user,
    role,
    permissions,
    mustChangePassword,
    isLoading,
    sessionError,
    isAuthenticated: Boolean(user && getAccessToken()),
    login,
    logout,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    completePasswordChange,
    retrySession
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
