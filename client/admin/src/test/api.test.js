import { describe, it, expect, vi, beforeEach } from 'vitest';
import api, {
  setAccessToken,
  getAccessToken,
  clearAccessToken,
  registerAuthEventHandlers,
  normalizeApiError
} from '../services/api.js';

describe('API Client & Token Invariants', () => {
  beforeEach(() => {
    clearAccessToken();
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe('In-Memory Token Isolation', () => {
    it('stores the access token strictly in memory and never writes to localStorage, sessionStorage, or document.cookie', () => {
      const mockToken = 'mock_jwt_access_token_12345';
      setAccessToken(mockToken);

      expect(getAccessToken()).toBe(mockToken);

      // Verify zero storage leakage
      expect(localStorage.getItem('accessToken')).toBeNull();
      expect(localStorage.getItem('token')).toBeNull();
      expect(sessionStorage.getItem('accessToken')).toBeNull();
      expect(sessionStorage.getItem('token')).toBeNull();
      expect(document.cookie).not.toContain(mockToken);

      clearAccessToken();
      expect(getAccessToken()).toBeNull();
    });
  });

  describe('Single-Flight Token Refresh Interceptor', () => {
    it('collapses three simultaneous 401 failures into exactly ONE POST /auth/refresh call and retries all three', async () => {
      let refreshCallCount = 0;
      const initialToken = 'expired_access_token';
      const freshToken = 'brand_new_valid_access_token';
      setAccessToken(initialToken);

      // Mock axios adapter or spy on api.post
      const originalPost = api.post.bind(api);
      const postSpy = vi.spyOn(api, 'post').mockImplementation((url, data, config) => {
        if (url === '/auth/refresh') {
          refreshCallCount++;
          return Promise.resolve({
            data: {
              success: true,
              data: { accessToken: freshToken }
            }
          });
        }
        return originalPost(url, data, config);
      });

      // Simulate 3 protected requests that initially fail with 401
      let req1Attempts = 0;
      let req2Attempts = 0;
      let req3Attempts = 0;

      // Intercept axios request adapter
      api.defaults.adapter = async (config) => {
        if (config.url === '/test-endpoint-1') {
          req1Attempts++;
          if (config.headers['Authorization'] === `Bearer ${freshToken}`) {
            return { data: { success: true, result: 'data_1' }, status: 200 };
          }
          const err = new Error('Request failed with status code 401');
          err.response = { status: 401, data: { success: false, error: { code: 'UNAUTHORIZED' } } };
          err.config = config;
          throw err;
        }

        if (config.url === '/test-endpoint-2') {
          req2Attempts++;
          if (config.headers['Authorization'] === `Bearer ${freshToken}`) {
            return { data: { success: true, result: 'data_2' }, status: 200 };
          }
          const err = new Error('Request failed with status code 401');
          err.response = { status: 401, data: { success: false, error: { code: 'UNAUTHORIZED' } } };
          err.config = config;
          throw err;
        }

        if (config.url === '/test-endpoint-3') {
          req3Attempts++;
          if (config.headers['Authorization'] === `Bearer ${freshToken}`) {
            return { data: { success: true, result: 'data_3' }, status: 200 };
          }
          const err = new Error('Request failed with status code 401');
          err.response = { status: 401, data: { success: false, error: { code: 'UNAUTHORIZED' } } };
          err.config = config;
          throw err;
        }

        return { data: { success: true }, status: 200 };
      };

      // Launch 3 simultaneous requests
      const [res1, res2, res3] = await Promise.all([
        api.get('/test-endpoint-1'),
        api.get('/test-endpoint-2'),
        api.get('/test-endpoint-3')
      ]);

      // Exactly ONE refresh call occurred!
      expect(refreshCallCount).toBe(1);

      // All three resolved successfully with fresh data
      expect(res1.data.result).toBe('data_1');
      expect(res2.data.result).toBe('data_2');
      expect(res3.data.result).toBe('data_3');

      // The in-memory access token was updated
      expect(getAccessToken()).toBe(freshToken);

      postSpy.mockRestore();
    });

    it('clears session and notifies onSessionExpired when token refresh fails', async () => {
      let expiredNotified = false;
      registerAuthEventHandlers({
        onSessionExpired: () => {
          expiredNotified = true;
        },
        onPasswordChangeRequired: vi.fn()
      });

      setAccessToken('invalid_token');

      // Mock refresh failure (HTTP 401 / expired cookie)
      vi.spyOn(api, 'post').mockImplementation((url) => {
        if (url === '/auth/refresh') {
          const err = new Error('Refresh token invalid');
          err.response = { status: 401, data: { success: false, error: { code: 'INVALID_TOKEN' } } };
          return Promise.reject(err);
        }
        return Promise.resolve({ data: {} });
      });

      api.defaults.adapter = async (config) => {
        const err = new Error('Unauthorized');
        err.response = { status: 401, data: { success: false, error: { code: 'UNAUTHORIZED' } } };
        err.config = config;
        throw err;
      };

      await expect(api.get('/protected-profile')).rejects.toThrow();

      // Token cleared and handler called
      expect(getAccessToken()).toBeNull();
      expect(expiredNotified).toBe(true);
    });
  });

  describe('Error Normalization & 403 PASSWORD_CHANGE_REQUIRED Handling', () => {
    it('triggers onPasswordChangeRequired when response is 403 PASSWORD_CHANGE_REQUIRED', async () => {
      let changePasswordNotified = false;
      registerAuthEventHandlers({
        onSessionExpired: vi.fn(),
        onPasswordChangeRequired: () => {
          changePasswordNotified = true;
        }
      });

      api.defaults.adapter = async (config) => {
        const err = new Error('Password change required');
        err.response = {
          status: 403,
          data: {
            success: false,
            error: {
              code: 'PASSWORD_CHANGE_REQUIRED',
              message: 'Password change required before accessing other resources.'
            }
          }
        };
        err.config = config;
        throw err;
      };

      await expect(api.get('/protected-resource')).rejects.toThrow('Password change required');
      expect(changePasswordNotified).toBe(true);
    });

    it('normalizes error responses with { status, code, message, details }', () => {
      // 1. API envelope error
      const apiErr = {
        response: {
          status: 422,
          data: {
            error: {
              code: 'OVERPAYMENT',
              message: 'Payment amount exceeds balance',
              details: [{ field: 'amount', message: 'Too large' }]
            }
          }
        }
      };
      const norm1 = normalizeApiError(apiErr);
      expect(norm1.status).toBe(422);
      expect(norm1.code).toBe('OVERPAYMENT');
      expect(norm1.message).toBe('Payment amount exceeds balance');
      expect(norm1.details).toHaveLength(1);

      // 2. 423 Account Locked
      const lockedErr = { response: { status: 423 } };
      const norm2 = normalizeApiError(lockedErr);
      expect(norm2.status).toBe(423);
      expect(norm2.code).toBe('ACCOUNT_LOCKED');

      // 3. 429 Too Many Requests
      const rateErr = { response: { status: 429 } };
      const norm3 = normalizeApiError(rateErr);
      expect(norm3.status).toBe(429);
      expect(norm3.code).toBe('TOO_MANY_REQUESTS');

      // 4. Network Error
      const netErr = { request: {} };
      const norm4 = normalizeApiError(netErr);
      expect(norm4.status).toBe(0);
      expect(norm4.code).toBe('NETWORK_ERROR');
    });
  });
});
