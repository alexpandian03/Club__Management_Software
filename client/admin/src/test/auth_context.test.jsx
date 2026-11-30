import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth, parseSessionUser } from '../context/AuthContext.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';
import RequireAuth from '../components/guards/RequireAuth.jsx';
import api from '../services/api.js';

// Seeded role permission configurations from server/scripts/seed.js & PRD Section 5.1
const SEEDED_ROLES = {
  superAdmin: {
    name: 'Super Admin',
    permissions: ['*']
  },
  clubAdmin: {
    name: 'Club Admin',
    permissions: [
      'settings:read',
      'users:read',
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
    ]
  },
  accountsManager: {
    name: 'Accounts Manager',
    permissions: [
      'members:read',
      'subscriptions:read',
      'subscriptions:manage',
      'payments:read',
      'payments:create',
      'payments:reverse',
      'accounts:read',
      'accounts:manage',
      'projects:read',
      'meetings:read',
      'uploads:create',
      'dashboard:read'
    ]
  },
  projectManager: {
    name: 'Project Manager',
    permissions: [
      'members:read',
      'projects:read',
      'projects:create',
      'projects:update',
      'projects:delete',
      'meetings:read',
      'project_expense_create',
      'uploads:create',
      'dashboard:read'
    ]
  },
  contentManager: {
    name: 'Content Manager',
    permissions: [
      'pages:read',
      'pages:manage',
      'news:read',
      'news:manage',
      'enquiries:read',
      'uploads:create',
      'dashboard:read'
    ]
  }
};

/**
 * Builds mock response using the exact real server response shape for GET /auth/me:
 * { success: true, data: { user: { _id, email, role, permissions, mustChangePassword } } }
 */
const buildRealServerMeResponse = (roleName, permissions, overrides = {}) => ({
  data: {
    success: true,
    data: {
      user: {
        _id: 'usr_test_6739f82d1a2b3c4d5e6f7a8b',
        email: `${roleName.toLowerCase().replace(/\s+/g, '')}@ourclub.org`,
        role: roleName,
        permissions,
        mustChangePassword: false,
        ...overrides
      }
    }
  }
});

const renderWithProviders = (ui) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {ui}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('AuthContext & Session Parser Architecture', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. parseSessionUser Canonical Parser', () => {
    it('correctly parses real server GET /auth/me response', () => {
      const serverResponse = {
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_1',
              email: 'superadmin@ourclub.org',
              role: 'Super Admin',
              permissions: ['*'],
              mustChangePassword: false
            }
          }
        }
      };

      const parsed = parseSessionUser(serverResponse, null, { requireFullProfile: true });

      expect(parsed.isValid).toBe(true);
      expect(parsed.error).toBeNull();
      expect(parsed.user).toEqual({
        _id: 'usr_1',
        email: 'superadmin@ourclub.org',
        role: 'Super Admin',
        permissions: ['*'],
        mustChangePassword: false
      });
      expect(parsed.role).toEqual({ name: 'Super Admin' });
      expect(parsed.permissions).toEqual(['*']);
    });

    it('correctly parses real server POST /auth/login response (without permissions)', () => {
      const loginResponse = {
        data: {
          success: true,
          data: {
            accessToken: 'jwt_access_token_123',
            user: {
              _id: 'usr_2',
              email: 'treasurer@ourclub.org',
              role: 'Accounts Manager',
              mustChangePassword: false
            }
          }
        }
      };

      const parsed = parseSessionUser(loginResponse);

      expect(parsed.isValid).toBe(true);
      expect(parsed.accessToken).toBe('jwt_access_token_123');
      expect(parsed.user.role).toBe('Accounts Manager');
      expect(parsed.role).toEqual({ name: 'Accounts Manager' });
      expect(parsed.permissions).toEqual([]);
    });

    it('prevents a login response without permissions from overwriting existing permissions', () => {
      const existingUser = {
        _id: 'usr_3',
        email: 'admin@ourclub.org',
        role: 'Club Admin',
        permissions: ['members:read', 'settings:read'],
        mustChangePassword: false
      };

      const loginResponseWithoutPerms = {
        data: {
          success: true,
          data: {
            accessToken: 'new_token',
            user: {
              _id: 'usr_3',
              email: 'admin@ourclub.org',
              role: 'Club Admin',
              mustChangePassword: false
            }
          }
        }
      };

      const parsed = parseSessionUser(loginResponseWithoutPerms, existingUser);

      // Must retain existing permissions
      expect(parsed.permissions).toEqual(['members:read', 'settings:read']);
      expect(parsed.user.permissions).toEqual(['members:read', 'settings:read']);
    });

    it('rejects response missing role when full profile is required', () => {
      const badResponse = {
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_4',
              email: 'norole@ourclub.org',
              role: '',
              permissions: ['*'],
              mustChangePassword: false
            }
          }
        }
      };

      const parsed = parseSessionUser(badResponse, null, { requireFullProfile: true });

      expect(parsed.isValid).toBe(false);
      expect(parsed.error).toContain('Assigned administrative role is missing');
      expect(parsed.role).toBeNull();
    });

    it('rejects response when permissions is missing or not an array', () => {
      const badResponse = {
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_5',
              email: 'noperms@ourclub.org',
              role: 'Content Manager',
              permissions: null,
              mustChangePassword: false
            }
          }
        }
      };

      const parsed = parseSessionUser(badResponse, null, { requireFullProfile: true });

      expect(parsed.isValid).toBe(false);
      expect(parsed.error).toContain('Permissions matrix is missing or invalid');
    });
  });

  describe('2. Contract Tests: Real Server Response Shape & Sidebar Visibility (All 5 Seeded Roles)', () => {
    it('Super Admin (permissions: ["*"]) sees all 12 sidebar navigation items', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_super' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.superAdmin.name, SEEDED_ROLES.superAdmin.permissions)
      );

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('People and dues')).toBeInTheDocument();
        expect(screen.getByText('Club')).toBeInTheDocument();
        expect(screen.getByText('Website')).toBeInTheDocument();
        expect(screen.getByText('Admin')).toBeInTheDocument();

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Members')).toBeInTheDocument();
        expect(screen.getByText('Subscriptions')).toBeInTheDocument();
        expect(screen.getByText('Payments')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Projects')).toBeInTheDocument();
        expect(screen.getByText('Meetings')).toBeInTheDocument();
        expect(screen.getByText('Pages')).toBeInTheDocument();
        expect(screen.getByText('News')).toBeInTheDocument();
        expect(screen.getByText('Enquiries')).toBeInTheDocument();
        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.queryByText('Roles')).not.toBeInTheDocument();
        expect(screen.getByText('Settings')).toBeInTheDocument();
      });
    });

    it('Club Admin sees all 12 sidebar navigation items', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_admin' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.clubAdmin.name, SEEDED_ROLES.clubAdmin.permissions)
      );

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('People and dues')).toBeInTheDocument();
        expect(screen.getByText('Club')).toBeInTheDocument();
        expect(screen.getByText('Website')).toBeInTheDocument();
        expect(screen.getByText('Admin')).toBeInTheDocument();

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Members')).toBeInTheDocument();
        expect(screen.getByText('Subscriptions')).toBeInTheDocument();
        expect(screen.getByText('Payments')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Projects')).toBeInTheDocument();
        expect(screen.getByText('Meetings')).toBeInTheDocument();
        expect(screen.getByText('Pages')).toBeInTheDocument();
        expect(screen.getByText('News')).toBeInTheDocument();
        expect(screen.getByText('Enquiries')).toBeInTheDocument();
        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.queryByText('Roles')).not.toBeInTheDocument();
        expect(screen.getByText('Settings')).toBeInTheDocument();
      });
    });

    it('Accounts Manager sees exactly financial, operational, and member items (7 items)', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_accts' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.accountsManager.name, SEEDED_ROLES.accountsManager.permissions)
      );

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        // Visible items
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Members')).toBeInTheDocument();
        expect(screen.getByText('Subscriptions')).toBeInTheDocument();
        expect(screen.getByText('Payments')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Projects')).toBeInTheDocument();
        expect(screen.getByText('Meetings')).toBeInTheDocument();

        // Hidden items
        expect(screen.queryByText('Pages')).not.toBeInTheDocument();
        expect(screen.queryByText('News')).not.toBeInTheDocument();
        expect(screen.queryByText('Enquiries')).not.toBeInTheDocument();
        expect(screen.queryByText('Users')).not.toBeInTheDocument();
        expect(screen.queryByText('Roles')).not.toBeInTheDocument();
        expect(screen.queryByText('Settings')).not.toBeInTheDocument();
      });
    });

    it('Project Manager sees Accounts (via project_expense_create), Projects, Meetings, Members, Dashboard (5 items)', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_pm' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.projectManager.name, SEEDED_ROLES.projectManager.permissions)
      );

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        // Visible
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Members')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Projects')).toBeInTheDocument();
        expect(screen.getByText('Meetings')).toBeInTheDocument();

        // Hidden
        expect(screen.queryByText('Subscriptions')).not.toBeInTheDocument();
        expect(screen.queryByText('Payments')).not.toBeInTheDocument();
        expect(screen.queryByText('Pages')).not.toBeInTheDocument();
        expect(screen.queryByText('News')).not.toBeInTheDocument();
        expect(screen.queryByText('Enquiries')).not.toBeInTheDocument();
        expect(screen.queryByText('Users')).not.toBeInTheDocument();
        expect(screen.queryByText('Roles')).not.toBeInTheDocument();
        expect(screen.queryByText('Settings')).not.toBeInTheDocument();
      });
    });

    it('Content Manager sees Content items (Pages, News, Enquiries) and Dashboard (4 items)', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_cm' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.contentManager.name, SEEDED_ROLES.contentManager.permissions)
      );

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        // Group headings visibility
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Website')).toBeInTheDocument();
        expect(screen.queryByText('People and dues')).not.toBeInTheDocument();
        expect(screen.queryByText('Club')).not.toBeInTheDocument();
        expect(screen.queryByText('Admin')).not.toBeInTheDocument();

        // Visible
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Pages')).toBeInTheDocument();
        expect(screen.getByText('News')).toBeInTheDocument();
        expect(screen.getByText('Enquiries')).toBeInTheDocument();

        // Hidden
        expect(screen.queryByText('Members')).not.toBeInTheDocument();
        expect(screen.queryByText('Subscriptions')).not.toBeInTheDocument();
        expect(screen.queryByText('Payments')).not.toBeInTheDocument();
        expect(screen.queryByText('Accounts')).not.toBeInTheDocument();
        expect(screen.queryByText('Projects')).not.toBeInTheDocument();
        expect(screen.queryByText('Meetings')).not.toBeInTheDocument();
        expect(screen.queryByText('Users')).not.toBeInTheDocument();
        expect(screen.queryByText('Roles')).not.toBeInTheDocument();
        expect(screen.queryByText('Settings')).not.toBeInTheDocument();
      });
    });
  });

  describe('3. Wrong Shape Resilience: Produces Error State, Not Empty Sidebar', () => {
    it('shows error state with retry button when /auth/me returns missing role', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_bad' } }
      });
      // Wrong shape: role is empty string
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_bad_1',
              email: 'broken@ourclub.org',
              role: '',
              permissions: ['*'],
              mustChangePassword: false
            }
          }
        }
      });

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        // Must show error state
        expect(screen.getByText('Session Error')).toBeInTheDocument();
        expect(screen.getByText(/Assigned administrative role is missing/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Try Again/i })).toBeInTheDocument();
      });

      // Must NOT render navigation items as an empty sidebar
      expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
      expect(screen.queryByText('Members')).not.toBeInTheDocument();
    });

    it('shows error state with retry button when /auth/me returns invalid permissions (null)', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_bad_perms' } }
      });
      // Wrong shape: permissions is null (not an array)
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_bad_2',
              email: 'noperms@ourclub.org',
              role: 'Super Admin',
              permissions: null,
              mustChangePassword: false
            }
          }
        }
      });

      renderWithProviders(
        <AuthProvider>
          <Sidebar isOpen={false} onClose={() => {}} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Session Error')).toBeInTheDocument();
        expect(screen.getByText(/Permissions matrix is missing or invalid/i)).toBeInTheDocument();
      });

      expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    });

    it('RequireAuth blocks rendering children and renders ErrorState when session fails', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_bad' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            user: {
              _id: 'usr_bad_3',
              email: 'broken@ourclub.org',
              role: '', // missing role
              permissions: ['*']
            }
          }
        }
      });

      renderWithProviders(
        <AuthProvider>
          <RequireAuth>
            <div data-testid="protected-content">Confidential Content</div>
          </RequireAuth>
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText(/Session Load Error/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Try Again/i })).toBeInTheDocument();
      });

      // Protected content is strictly suppressed
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    });
  });

  describe('4. Wildcard (*) Grants Full Access', () => {
    it('evaluates wildcard (*) to grant any requested permission', async () => {
      vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { accessToken: 'token_super' } }
      });
      vi.spyOn(api, 'get').mockResolvedValueOnce(
        buildRealServerMeResponse(SEEDED_ROLES.superAdmin.name, SEEDED_ROLES.superAdmin.permissions)
      );

      let authInstance;
      const Consumer = () => {
        authInstance = useAuth();
        return <div>Loaded</div>;
      };

      renderWithProviders(
        <AuthProvider>
          <Consumer />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Loaded')).toBeInTheDocument();
        expect(authInstance.isLoading).toBe(false);
      });

      expect(authInstance.hasPermission('settings:read')).toBe(true);
      expect(authInstance.hasPermission('users:manage')).toBe(true);
      expect(authInstance.hasPermission('arbitrary_future_permission')).toBe(true);
      expect(authInstance.hasAnyPermission(['nonexistent:read', 'arbitrary:manage'])).toBe(true);
      expect(authInstance.hasAllPermissions(['members:read', 'accounts:manage', 'payments:reverse'])).toBe(true);
    });
  });
});
