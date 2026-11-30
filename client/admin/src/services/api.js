import axios from 'axios';

/**
 * In-Memory Token Store
 * Invariant: The access token lives ONLY in memory.
 * Never write to localStorage, sessionStorage, or JavaScript-accessible cookies.
 */
let inMemoryAccessToken = null;
let tokenVersion = 0;

export const getAccessToken = () => inMemoryAccessToken;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token;
  tokenVersion += 1;
};

export const clearAccessToken = () => {
  inMemoryAccessToken = null;
  tokenVersion += 1;
};

/**
 * Event callbacks for AuthContext synchronization
 */
let sessionExpiredHandler = null;
let passwordChangeRequiredHandler = null;
let logoutSyncHandler = null;

export const registerAuthEventHandlers = ({
  onSessionExpired,
  onPasswordChangeRequired,
  onLogoutSync
}) => {
  sessionExpiredHandler = onSessionExpired;
  passwordChangeRequiredHandler = onPasswordChangeRequired;
  logoutSyncHandler = onLogoutSync;
};

/**
 * Standardized API Error Normalization
 * Extracts { status, code, message, details } from the API error envelope.
 */
export const normalizeApiError = (error) => {
  if (error.normalized) {
    return error;
  }

  const response = error.response;
  let code = 'UNKNOWN_ERROR';
  let message = error.message || 'An unexpected error occurred.';
  let details = [];
  const status = response ? response.status : 0;

  if (response?.data?.error) {
    const apiErr = response.data.error;
    code = apiErr.code || code;
    message = apiErr.message || message;
    details = apiErr.details || [];
  } else if (response) {
    if (status === 401) {
      code = 'UNAUTHORIZED';
      message = 'Invalid email or password.';
    } else if (status === 403) {
      code = 'FORBIDDEN';
      message = 'You do not have permission to perform this action.';
    } else if (status === 423) {
      code = 'ACCOUNT_LOCKED';
      message = 'Account is temporarily locked. Please wait 15 minutes or contact a Super Admin.';
    } else if (status === 429) {
      code = 'TOO_MANY_REQUESTS';
      message = 'Too many requests. Please slow down and try again.';
    } else {
      code = `HTTP_${status}`;
      message = response.statusText || 'Server error occurred.';
    }
  } else if (error.request) {
    code = 'NETWORK_ERROR';
    message = 'Network error. Please check your internet connection.';
  }

  const normalized = new Error(message);
  normalized.normalized = true;
  normalized.status = status;
  normalized.code = code;
  normalized.details = details;
  return normalized;
};

/**
 * Axios Instance
 * withCredentials: true ensures HttpOnly refresh token cookie is sent with /auth/refresh & /auth/logout
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Single-flight refresh state & cross-tab BroadcastChannel
const AUTH_REFRESH_LOCK_NAME = 'club_mgmt_auth_refresh';
const AUTH_BROADCAST_CHANNEL_NAME = 'club_mgmt_auth_channel';

let inFlightRefreshPromise = null;
let authChannel = null;

const getAuthChannel = () => {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!authChannel) {
    authChannel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL_NAME);
    authChannel.onmessage = (event) => {
      const data = event?.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'TOKEN_REFRESHED' && data.accessToken) {
        setAccessToken(data.accessToken);
      } else if (data.type === 'LOGOUT' || data.type === 'SESSION_EXPIRED') {
        clearAccessToken();
        if (logoutSyncHandler) {
          logoutSyncHandler(data.type === 'SESSION_EXPIRED');
        }
      }
    };
  }
  return authChannel;
};

// Initialize listener eagerly in browser environments
if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  getAuthChannel();
}

export const broadcastAuthEvent = (payload) => {
  try {
    getAuthChannel()?.postMessage(payload);
  } catch {
    // Ignore channel errors if closed or unsupported
  }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const performRefreshRequest = async () => {
  const res = await api.post('/auth/refresh');
  const newAccessToken = res.data?.data?.accessToken;
  if (!newAccessToken) {
    throw new Error('Refresh response missing access token');
  }
  setAccessToken(newAccessToken);
  broadcastAuthEvent({ type: 'TOKEN_REFRESHED', accessToken: newAccessToken });
  return newAccessToken;
};

/**
 * Cross-tab and per-tab single-flight access token refresh.
 * Uses Web Locks API + BroadcastChannel when available; falls back to
 * per-tab single-flight + 1 jittered retry on 401.
 */
export const refreshAccessToken = async () => {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    const versionBefore = tokenVersion;

    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(AUTH_REFRESH_LOCK_NAME, async () => {
        if (tokenVersion !== versionBefore && getAccessToken()) {
          return getAccessToken();
        }
        return performRefreshRequest();
      });
    }

    // Fallback when Web Locks API is unavailable
    try {
      return await performRefreshRequest();
    } catch (err) {
      if (err?.response?.status === 401 || err?.status === 401) {
        const jitterMs = 50 + Math.floor(Math.random() * 100);
        await sleep(jitterMs);
        return performRefreshRequest();
      }
      throw err;
    }
  })().finally(() => {
    inFlightRefreshPromise = null;
  });

  return inFlightRefreshPromise;
};

export const resetAuthSyncStateForTests = () => {
  inFlightRefreshPromise = null;
  clearAccessToken();
};

/**
 * Request Interceptor: Attach in-memory Bearer token
 */
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    // Allow the browser to set Content-Type with multipart boundary when sending FormData
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error))
);

/**
 * Response Interceptor: Single-flight 401 refresh queue & error normalization
 */
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on auth endpoints or if already retried
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/logout');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        const newAccessToken = await refreshAccessToken();
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        clearAccessToken();
        broadcastAuthEvent({ type: 'SESSION_EXPIRED' });

        if (sessionExpiredHandler) {
          sessionExpiredHandler();
        }

        return Promise.reject(normalizeApiError(refreshErr));
      }
    }

    // Handle 403 PASSWORD_CHANGE_REQUIRED
    if (
      error.response?.status === 403 &&
      error.response?.data?.error?.code === 'PASSWORD_CHANGE_REQUIRED'
    ) {
      if (passwordChangeRequiredHandler) {
        passwordChangeRequiredHandler();
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export { api };
export default api;
