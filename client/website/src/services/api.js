import axios from 'axios';

const rawBaseUrl = import.meta.env.VITE_API_BASE || '/api/v1';

export const apiClient = axios.create({
  baseURL: rawBaseUrl,
  withCredentials: false,
  timeout: 10000,
  headers: {
    Accept: 'application/json'
  }
});

// Guard: Public website ONLY calls /public endpoints with ZERO credentials or auth headers
apiClient.interceptors.request.use((config) => {
  const url = config.url || '';
  if (!url.startsWith('/public') && !url.startsWith('public')) {
    throw new Error(`Security Violation: Public client attempted to access non-public route: ${url}`);
  }

  // Ensure zero authorization or cookie transmission
  if (config.headers) {
    delete config.headers.Authorization;
    delete config.headers.authorization;
  }
  config.withCredentials = false;

  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    let normalized = {
      code: 'NETWORK_ERROR',
      message: 'Unable to connect to the server. Please check your internet connection.',
      details: null,
      status: error.response?.status || 0
    };

    if (error.response?.data?.error) {
      const err = error.response.data.error;
      normalized.code = err.code || 'API_ERROR';
      normalized.message = err.message || 'An unexpected error occurred.';
      normalized.details = err.details || null;
    } else if (error.response?.status === 404) {
      normalized.code = 'NOT_FOUND';
      normalized.message = 'The requested resource was not found.';
    } else if (error.response?.status === 429) {
      normalized.code = 'RATE_LIMITED';
      normalized.message = 'Too many requests, please try again in a few minutes.';
    } else if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
      normalized.code = 'TIMEOUT';
      normalized.message = 'The server took too long to respond. Please try again.';
    }

    return Promise.reject(normalized);
  }
);

export default apiClient;
