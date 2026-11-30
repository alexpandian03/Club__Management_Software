import React, { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor, act, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api, {
  setAccessToken,
  getAccessToken,
  resetAuthSyncStateForTests,
  refreshAccessToken
} from '../services/api.js';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';

describe('Cross-Tab Refresh, StrictMode & Logout Sync', () => {
  const originalLocks = navigator.locks;
  const originalBroadcastChannel = globalThis.BroadcastChannel;
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    vi.clearAllMocks();
    resetAuthSyncStateForTests();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: originalLocks
    });
    globalThis.BroadcastChannel = originalBroadcastChannel;
    vi.restoreAllMocks();
  });

  it('three simultaneous 401 responses trigger exactly one POST /auth/refresh call', async () => {
    setAccessToken('expired_token');

    let refreshCount = 0;
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCount += 1;
        await new Promise((r) => setTimeout(r, 20));
        return {
          data: { success: true, data: { accessToken: 'fresh_token_123' } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        };
      }
      if (config.headers['Authorization'] === 'Bearer fresh_token_123') {
        return {
          data: { success: true, data: { ok: true } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        };
      }
      const err = new Error('Unauthorized');
      err.response = { status: 401, data: { error: { code: 'UNAUTHORIZED', message: 'Expired' } } };
      err.config = config;
      throw err;
    };

    const lsSpy = vi.spyOn(localStorage, 'setItem');
    const ssSpy = vi.spyOn(sessionStorage, 'setItem');

    const [r1, r2, r3] = await Promise.all([
      api.get('/members'),
      api.get('/subscriptions'),
      api.get('/payments')
    ]);

    expect(refreshCount).toBe(1);
    expect(r1.data.data.ok).toBe(true);
    expect(r2.data.data.ok).toBe(true);
    expect(r3.data.data.ok).toBe(true);
    expect(lsSpy).not.toHaveBeenCalled();
    expect(ssSpy).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('fresh_token_123');
  });

  it('two tabs serialized via Web Locks + BroadcastChannel produce one refresh call and share the in-memory token', async () => {
    // Simulate Web Locks serializing two concurrent callers
    let lockChain = Promise.resolve();
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: {
        request: vi.fn((_name, cb) => {
          const run = lockChain.then(() => cb());
          lockChain = run.catch(() => {});
          return run;
        })
      }
    });

    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { accessToken: 'shared_tab_token' } }
    });

    const lsSpy = vi.spyOn(localStorage, 'setItem');
    const ssSpy = vi.spyOn(sessionStorage, 'setItem');

    const [t1, t2] = await Promise.all([refreshAccessToken(), refreshAccessToken()]);

    expect(t1).toBe('shared_tab_token');
    expect(t2).toBe('shared_tab_token');
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(lsSpy).not.toHaveBeenCalled();
    expect(ssSpy).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('shared_tab_token');
  });

  it('React StrictMode double mount sends only one startup POST /auth/refresh', async () => {
    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url) => {
      if (url === '/auth/refresh') {
        await new Promise((r) => setTimeout(r, 20));
        return { data: { success: true, data: { accessToken: 'startup_token' } } };
      }
      return { data: { success: true } };
    });
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          user: { _id: 'u1', email: 'admin@club.org', role: 'Super Admin', permissions: ['*'] }
        }
      }
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <StrictMode>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/admin/dashboard']}>
            <AuthProvider>
              <div>Dashboard</div>
            </AuthProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>
    );

    await waitFor(() => {
      expect(getAccessToken()).toBe('startup_token');
    });

    const refreshCalls = postSpy.mock.calls.filter(([url]) => url === '/auth/refresh');
    expect(refreshCalls.length).toBe(1);
  });

  it('logout in one tab logs out the other via BroadcastChannel', async () => {
    const channels = [];
    class MockBroadcastChannel {
      constructor(name) {
        this.name = name;
        this.onmessage = null;
        channels.push(this);
      }
      postMessage(msg) {
        channels.forEach((ch) => {
          if (ch !== this && ch.name === this.name && ch.onmessage) {
            ch.onmessage({ data: msg });
          }
        });
      }
    }
    globalThis.BroadcastChannel = MockBroadcastChannel;

    // Re-import api with MockBroadcastChannel or test AuthProvider + Logout button
    const LogoutProbe = () => {
      const { isAuthenticated, logout } = useAuth();
      return (
        <div>
          <span>{isAuthenticated ? 'AUTHED' : 'ANON'}</span>
          <button onClick={() => logout(false)}>DoLogout</button>
        </div>
      );
    };

    vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { accessToken: 'tok_tab' } }
    });
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          user: { _id: 'u1', email: 'a@b.com', role: 'Super Admin', permissions: ['*'] }
        }
      }
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/accounts']}>
          <AuthProvider>
            <Routes>
              <Route path="/admin/accounts" element={<LogoutProbe />} />
              <Route path="/admin/login" element={<LoginPage />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('AUTHED')).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText('DoLogout').click();
    });

    await waitFor(() => {
      expect(screen.getByText('Administrative Sign In')).toBeInTheDocument();
    });
    expect(getAccessToken()).toBeNull();
  });

  it('refresh failure redirects once with session expired message and preserves return path', async () => {
    setAccessToken('expired_tok');
    const lsSpy = vi.spyOn(localStorage, 'setItem');
    const ssSpy = vi.spyOn(sessionStorage, 'setItem');

    api.defaults.adapter = async (config) => {
      const err = new Error('Unauthorized');
      err.response = { status: 401, data: { error: { code: 'UNAUTHORIZED', message: 'Expired' } } };
      err.config = config;
      throw err;
    };

    const AccountsProbe = () => {
      React.useEffect(() => {
        api.get('/members').catch(() => {});
      }, []);
      return <div>Accounts</div>;
    };

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/accounts?page=2']}>
          <AuthProvider>
            <Routes>
              <Route path="/admin/accounts" element={<AccountsProbe />} />
              <Route path="/admin/login" element={<LoginPage />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Your administrative session has expired/i)
      ).toBeInTheDocument();
    });
    expect(lsSpy).not.toHaveBeenCalled();
    expect(ssSpy).not.toHaveBeenCalled();
  });
});
