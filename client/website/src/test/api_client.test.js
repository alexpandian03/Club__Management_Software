import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { apiClient } from '../services/api.js';

describe('Public API Client Security & Error Normalization', () => {
  it('never sends credentials (withCredentials: false) and strips any Authorization header', async () => {
    // Inspect request interceptor directly
    const interceptor = apiClient.interceptors.request.handlers[0].fulfilled;

    const config = {
      url: '/public/settings',
      headers: {
        Authorization: 'Bearer malicious-token',
        authorization: 'Bearer malicious-token',
        Accept: 'application/json'
      },
      withCredentials: true
    };

    const transformed = interceptor(config);

    expect(transformed.withCredentials).toBe(false);
    expect(transformed.headers.Authorization).toBeUndefined();
    expect(transformed.headers.authorization).toBeUndefined();
  });

  it('strictly rejects any request to non-public endpoints', async () => {
    const interceptor = apiClient.interceptors.request.handlers[0].fulfilled;

    expect(() => {
      interceptor({ url: '/admin/members', headers: {} });
    }).toThrow(/Security Violation: Public client attempted to access non-public route/i);

    expect(() => {
      interceptor({ url: '/api/v1/users', headers: {} });
    }).toThrow(/Security Violation/i);
  });

  it('allows valid /public endpoints through the request interceptor', () => {
    const interceptor = apiClient.interceptors.request.handlers[0].fulfilled;
    const config = { url: '/public/projects', headers: {} };
    const transformed = interceptor(config);
    expect(transformed.url).toBe('/public/projects');
  });

  it('normalizes 404 response to NOT_FOUND error code', async () => {
    const responseReject = apiClient.interceptors.response.handlers[0].rejected;

    const error404 = {
      response: {
        status: 404,
        data: {
          error: { code: 'NOT_FOUND', message: 'Project not found' }
        }
      }
    };

    await expect(responseReject(error404)).rejects.toEqual({
      code: 'NOT_FOUND',
      message: 'Project not found',
      details: null,
      status: 404
    });
  });

  it('normalizes 429 response to RATE_LIMITED friendly message', async () => {
    const responseReject = apiClient.interceptors.response.handlers[0].rejected;

    const error429 = {
      response: {
        status: 429,
        data: {}
      }
    };

    await expect(responseReject(error429)).rejects.toEqual({
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again in a few minutes.',
      details: null,
      status: 429
    });
  });

  it('normalizes network errors to retry-friendly envelope', async () => {
    const responseReject = apiClient.interceptors.response.handlers[0].rejected;

    const networkError = {
      message: 'Network Error',
      response: undefined
    };

    await expect(responseReject(networkError)).rejects.toEqual({
      code: 'NETWORK_ERROR',
      message: 'Unable to connect to the server. Please check your internet connection.',
      details: null,
      status: 0
    });
  });
});
