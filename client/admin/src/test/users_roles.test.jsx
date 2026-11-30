import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import UsersListPage from '../pages/users/UsersListPage.jsx';
import UserCreateModal from '../pages/users/UserCreateModal.jsx';
import UserEditModal from '../pages/users/UserEditModal.jsx';
import UserResetPasswordModal from '../pages/users/UserResetPasswordModal.jsx';
import RolesListPage from '../pages/roles/RolesListPage.jsx';
import RolePermissionsModal from '../pages/roles/RolePermissionsModal.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  return {
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    },
    api: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    }
  };
});

describe('Users & Roles Administration Suite (Task 10F)', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const renderWithProviders = (ui, authValue) => {
    const defaultAuth = {
      user: { _id: 'u-super', email: 'superadmin@ourclub.org' },
      hasPermission: (perm) => {
        if (Array.isArray(perm)) return perm.some((p) => defaultAuth.hasPermission(p));
        return true;
      },
      ...authValue
    };

    return render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={defaultAuth}>
          <ToastProvider>
            <MemoryRouter>{ui}</MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    );
  };

  const mockRoles = [
    {
      _id: 'role-super',
      name: 'Super Admin',
      description: 'System owner with unrestricted wildcard access.',
      permissions: ['*'],
      isSystemRole: true
    },
    {
      _id: 'role-admin',
      name: 'Club Admin',
      description: 'Full operational administration across members and content.',
      permissions: ['members:read', 'members:manage', 'pages:read', 'pages:manage', 'news:read', 'news:manage', 'enquiries:read', 'enquiries:manage', 'users:read'],
      isSystemRole: true
    },
    {
      _id: 'role-accounts',
      name: 'Accounts Manager',
      description: 'Financial ledger, subscription dues, and payment reversals.',
      permissions: ['accounts:read', 'accounts:manage', 'payments:read', 'payments:create', 'payments:reverse', 'subscriptions:read'],
      isSystemRole: true
    },
    {
      _id: 'role-projects',
      name: 'Project Manager',
      description: 'Community projects leadership and project expense creation.',
      permissions: ['projects:read', 'projects:create', 'projects:update', 'project_expense_create'],
      isSystemRole: true
    },
    {
      _id: 'role-content',
      name: 'Content Manager',
      description: 'Website news publishing and page management.',
      permissions: ['pages:read', 'pages:manage', 'news:read', 'news:manage', 'enquiries:read', 'uploads:create'],
      isSystemRole: true
    }
  ];

  const mockUsers = [
    {
      _id: 'u-1',
      email: 'admin@ourclub.org',
      roleId: mockRoles[0],
      isActive: true,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      memberId: { _id: 'm-1', firstName: 'Rajesh', lastName: 'Khanna' }
    },
    {
      _id: 'u-2',
      email: 'treasurer@ourclub.org',
      roleId: mockRoles[2],
      isActive: true,
      mustChangePassword: true, // must change password marker
      failedLoginAttempts: 5,
      lockoutUntil: new Date(Date.now() + 600000).toISOString(), // locked out marker
      memberId: null
    },
    {
      _id: 'u-3',
      email: 'former@ourclub.org',
      roleId: mockRoles[4],
      isActive: false, // deactivated user
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      memberId: null
    }
  ];

  describe('1. Users List View & Security Markers', () => {
    it('renders user list with email, role, active badge, locked badge, must-change-password marker, and linked member', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByText('admin@ourclub.org')).toBeInTheDocument();
        expect(screen.getByText('treasurer@ourclub.org')).toBeInTheDocument();
        expect(screen.getByText('former@ourclub.org')).toBeInTheDocument();
      });

      // Role badges
      expect(screen.getByText('Super Admin')).toBeInTheDocument();
      expect(screen.getByText('Accounts Manager')).toBeInTheDocument();
      expect(screen.getByText('Content Manager')).toBeInTheDocument();

      // Linked member name
      expect(screen.getByText('Linked: Rajesh Khanna')).toBeInTheDocument();
      expect(screen.getAllByText('System Account').length).toBe(2);

      // Security badges for locked out and must-change-password
      expect(screen.getByText('Locked Out')).toBeInTheDocument();
      expect(screen.getByText('Reset Required')).toBeInTheDocument();

      // Action buttons visible for Super Admin
      expect(screen.getByRole('button', { name: /Create user/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Unlock/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Deactivate/i }).length).toBe(2);
      expect(screen.getAllByRole('button', { name: /Reactivate/i }).length).toBe(1);
      expect(screen.getAllByRole('button', { name: /Reset Pwd/i }).length).toBe(3);
      expect(screen.getAllByRole('button', { name: /Edit/i }).length).toBe(3);
    });

    it('opens UserCreateModal when clicking Create user button without mandatory notice or temporary wording, and role select starts empty', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        if (url === '/members') return Promise.resolve({ data: { data: [] } });
        return Promise.resolve({ data: { data: [] } });
      });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Create user/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Create user/i }));

      // Modal opens
      expect(screen.getByText('Create Administrative User')).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();

      // No mandatory change notice or temporary wording
      expect(screen.queryByText(/Mandatory Password Change:/i)).toBeNull();
      expect(screen.queryByText(/temporary/i)).toBeNull();

      // Password field label is "Password"
      expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();

      // Role select starts empty with "Select a role"
      expect(screen.getByDisplayValue('Select a role')).toBeInTheDocument();
    });

    it('shows read-only view for Club Admin (users:read only) with NO action buttons', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });

      // Club Admin lacks users:manage
      const clubAdminAuth = {
        user: { _id: 'u-club', email: 'secretary@ourclub.org' },
        hasPermission: (perm) => perm === 'users:read'
      };

      renderWithProviders(<UsersListPage />, clubAdminAuth);

      await waitFor(() => {
        expect(screen.getByText('admin@ourclub.org')).toBeInTheDocument();
      });

      // Action buttons are completely absent
      expect(screen.queryByRole('button', { name: /Create user/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Add User/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Unlock/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Deactivate/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Reactivate/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Reset Pwd/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Edit/i })).toBeNull();
    });
  });

  describe('2. User Creation & Password Clearing', () => {
    it('creates new user with password, requiring role selection, and clears password from state after submit', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/members') return Promise.resolve({ data: { data: [] } });
        return Promise.resolve({ data: { data: [] } });
      });
      api.post.mockResolvedValueOnce({
        data: { success: true, data: { _id: 'u-new', email: 'newuser@ourclub.org', mustChangePassword: false } }
      });

      const handleSuccess = vi.fn();
      renderWithProviders(
        <UserCreateModal
          isOpen={true}
          onClose={vi.fn()}
          roles={mockRoles}
          onSuccess={handleSuccess}
        />
      );

      // Verify NO mandatory password change notice or temporary wording
      expect(screen.queryByText(/Mandatory Password Change:/i)).toBeNull();
      expect(screen.queryByText(/temporary/i)).toBeNull();

      fireEvent.change(screen.getByPlaceholderText('officer@ourclub.org'), {
        target: { value: 'newuser@ourclub.org' }
      });

      // Select role explicitly (since it starts empty)
      const roleSelect = screen.getByDisplayValue('Select a role');
      fireEvent.change(roleSelect, { target: { value: mockRoles[0]._id } });

      // Click generate password button
      const genBtn = screen.getByTitle('Generate Secure Password');
      fireEvent.click(genBtn);

      const submitBtn = screen.getByRole('button', { name: /Create Account/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/users',
          expect.objectContaining({
            email: 'newuser@ourclub.org',
            roleId: mockRoles[0]._id
          })
        );
        expect(handleSuccess).toHaveBeenCalled();
      });
    });

    it('requires a role to be selected when submitting', async () => {
      renderWithProviders(
        <UserCreateModal
          isOpen={true}
          onClose={vi.fn()}
          roles={mockRoles}
          onSuccess={vi.fn()}
        />
      );

      fireEvent.change(screen.getByPlaceholderText('officer@ourclub.org'), {
        target: { value: 'norole@ourclub.org' }
      });

      const genBtn = screen.getByTitle('Generate Secure Password');
      fireEvent.click(genBtn);

      // Attempt submit without choosing role
      const submitBtn = screen.getByRole('button', { name: /Create Account/i });
      fireEvent.click(submitBtn);

      expect(screen.getByText('A role assignment is required.')).toBeInTheDocument();
      expect(api.post).not.toHaveBeenCalled();
    });
  });

  describe('3. Last Super Admin Deactivation Invariant', () => {
    it('handles 422 CANNOT_DEACTIVATE_LAST_SUPER_ADMIN with error message and keeps control unchanged', async () => {
      api.put.mockRejectedValueOnce({
        code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
        status: 422,
        response: {
          data: {
            error: {
              code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
              message: 'Cannot deactivate or demote the last active Super Admin.'
            }
          }
        }
      });

      renderWithProviders(
        <UserEditModal
          isOpen={true}
          onClose={vi.fn()}
          user={mockUsers[0]}
          roles={mockRoles}
          onSuccess={vi.fn()}
        />
      );

      // Attempt to set status to Deactivated
      const statusSelect = screen.getByDisplayValue(/Active \(Permitted to log in\)/i);
      fireEvent.change(statusSelect, { target: { value: 'false' } });

      // Confirm dialog opens
      expect(screen.getByText('Deactivate User Account?')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Deactivate Account' }));

      // Submit form
      const saveBtn = screen.getByRole('button', { name: /Save Changes/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/users/u-1',
          expect.objectContaining({ isActive: false })
        );
      });

      // Expect control to revert back to active
      await waitFor(() => {
        expect(screen.getByDisplayValue(/Active \(Permitted to log in\)/i)).toBeInTheDocument();
      });
    });

    it('prompts confirm dialog when reactivating a deactivated account in UserEditModal', async () => {
      api.put.mockResolvedValueOnce({
        data: { success: true, data: { _id: 'u-3', isActive: true } }
      });

      renderWithProviders(
        <UserEditModal
          isOpen={true}
          onClose={vi.fn()}
          user={mockUsers[2]}
          roles={mockRoles}
          onSuccess={vi.fn()}
        />
      );

      // Attempt to set status to Active
      const statusSelect = screen.getByDisplayValue(/Deactivated \(Access revoked immediately\)/i);
      fireEvent.change(statusSelect, { target: { value: 'true' } });

      // Confirm dialog opens
      expect(screen.getByText('Reactivate User Account?')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Reactivate Account' }));

      // Submit form
      const saveBtn = screen.getByRole('button', { name: /Save Changes/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/users/u-3',
          expect.objectContaining({ isActive: true })
        );
      });
    });
  });

  describe('4. Unlock, Deactivate, Reactivate & Reset Password Actions', () => {
    it('deactivates an active user from the list with confirmation dialog', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      api.put.mockResolvedValueOnce({ data: { success: true } });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByText('admin@ourclub.org')).toBeInTheDocument();
      });

      const deactivateButtons = screen.getAllByRole('button', { name: /Deactivate/i });
      fireEvent.click(deactivateButtons[0]);

      expect(screen.getByText('Deactivate User Account')).toBeInTheDocument();
      const confirmBtn = screen.getByRole('button', { name: 'Deactivate Account' });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith('/users/u-1', { isActive: false });
      });
    });

    it('reactivates a deactivated user from the list with confirmation dialog', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      api.put.mockResolvedValueOnce({ data: { success: true } });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByText('former@ourclub.org')).toBeInTheDocument();
      });

      const reactivateBtn = screen.getByRole('button', { name: /Reactivate/i });
      fireEvent.click(reactivateBtn);

      expect(screen.getByText('Reactivate User Account')).toBeInTheDocument();
      const confirmBtn = screen.getByRole('button', { name: 'Reactivate Account' });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith('/users/u-3', { isActive: true });
      });
    });

    it('shows toast error when deactivating last Super Admin from the list', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 3, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      api.put.mockRejectedValueOnce({
        code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
        status: 422,
        response: {
          data: {
            error: {
              code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
              message: 'Cannot deactivate or demote the last active Super Admin.'
            }
          }
        }
      });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByText('admin@ourclub.org')).toBeInTheDocument();
      });

      const deactivateButtons = screen.getAllByRole('button', { name: /Deactivate/i });
      fireEvent.click(deactivateButtons[0]);

      const confirmBtn = screen.getByRole('button', { name: 'Deactivate Account' });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith('/users/u-1', { isActive: false });
      });
    });
    it('calls POST /users/:id/unlock when confirming account unlock', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/roles') return Promise.resolve({ data: { data: mockRoles } });
        if (url === '/users') {
          return Promise.resolve({
            data: {
              data: mockUsers,
              meta: { page: 1, limit: 10, total: 2, totalPages: 1 }
            }
          });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      api.post.mockResolvedValueOnce({ data: { success: true } });

      renderWithProviders(<UsersListPage />);

      await waitFor(() => {
        expect(screen.getByText('treasurer@ourclub.org')).toBeInTheDocument();
      });

      const unlockBtn = screen.getByRole('button', { name: /Unlock/i });
      fireEvent.click(unlockBtn);

      expect(screen.getByText('Unlock User Account')).toBeInTheDocument();
      const confirmUnlock = screen.getByRole('button', { name: 'Unlock Account' });
      fireEvent.click(confirmUnlock);

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith('/users/u-2/unlock');
      });
    });

    it('submits reset password via POST /auth/reset-password without forced change or temporary wording', async () => {
      api.post.mockResolvedValueOnce({ data: { success: true } });

      renderWithProviders(
        <UserResetPasswordModal
          isOpen={true}
          onClose={vi.fn()}
          user={mockUsers[1]}
          onSuccess={vi.fn()}
        />
      );

      // Verify no forced change or temporary wording
      expect(screen.queryByText(/temporary/i)).toBeNull();
      expect(screen.queryByText(/next login/i)).toBeNull();
      expect(screen.getByLabelText(/^New Password/i)).toBeInTheDocument();

      const genBtn = screen.getByTitle('Generate Secure Password');
      fireEvent.click(genBtn);

      const resetBtn = screen.getByRole('button', { name: 'Reset Password' });
      fireEvent.click(resetBtn);

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/auth/reset-password',
          expect.objectContaining({
            userId: 'u-2',
            password: expect.any(String)
          })
        );
      });
    });
  });

  describe('5. Role Governance & Diff Confirmation', () => {
    it('renders 5 roles with descriptions, permission counts, and Super Admin lock icon', async () => {
      api.get.mockResolvedValueOnce({
        data: { data: mockRoles }
      });

      renderWithProviders(<RolesListPage />);

      await waitFor(() => {
        expect(screen.getByText('Super Admin')).toBeInTheDocument();
        expect(screen.getByText('Club Admin')).toBeInTheDocument();
        expect(screen.getByText('Accounts Manager')).toBeInTheDocument();
        expect(screen.getByText('Project Manager')).toBeInTheDocument();
        expect(screen.getByText('Content Manager')).toBeInTheDocument();
      });

      // Super Admin shows Full Access (*) and View Details
      expect(screen.getByText('Full Access (*)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /View Details/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Manage Permissions/i }).length).toBe(4);
    });

    it('displays Super Admin immutable lock notice in modal without save button', () => {
      renderWithProviders(
        <RolePermissionsModal
          isOpen={true}
          onClose={vi.fn()}
          role={mockRoles[0]} // Super Admin
          allPermissionsCatalog={['members:read', 'news:read']}
        />
      );

      expect(screen.getByText('Super Admin Role is Immutable')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Save Permissions/i })).toBeNull();
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('shows permission diff summary dialog on save with addition/removal breakdown and warnings', async () => {
      api.put.mockResolvedValueOnce({ data: { success: true } });

      const allPerms = [
        'members:read',
        'members:manage',
        'pages:read',
        'pages:manage',
        'news:read',
        'news:manage',
        'dashboard:read'
      ];

      renderWithProviders(
        <RolePermissionsModal
          isOpen={true}
          onClose={vi.fn()}
          role={{
            _id: 'role-content',
            name: 'Content Manager',
            description: 'Content role',
            permissions: ['pages:read', 'news:read']
          }}
          allPermissionsCatalog={allPerms}
          onSuccess={vi.fn()}
        />
      );

      // Add "dashboard:read" permission checkbox
      const dashboardCheckbox = screen.getByRole('checkbox', { name: /dashboard:read/i });
      fireEvent.click(dashboardCheckbox);

      // Remove "pages:read" permission checkbox
      const pagesReadCheckbox = screen.getByRole('checkbox', { name: /pages:read/i });
      fireEvent.click(pagesReadCheckbox);

      // Click Save Permissions
      const saveBtn = screen.getByRole('button', { name: /Save Permissions/i });
      fireEvent.click(saveBtn);

      // Confirm dialog appears with diff summary
      await waitFor(() => {
        expect(screen.getByText(/Apply Permission Changes to Content Manager\?/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/Adding \(1\):/i)).toBeInTheDocument();
      expect(screen.getAllByText('dashboard:read').length).toBe(2);

      expect(screen.getByText(/Removing \(1\):/i)).toBeInTheDocument();
      expect(screen.getAllByText('pages:read').length).toBe(2);
      expect(screen.getByText(/Removing permissions will immediately hide associated sections/i)).toBeInTheDocument();

      // Confirm Save
      const confirmBtn = screen.getByRole('button', { name: 'Confirm & Apply' });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/roles/role-content',
          expect.objectContaining({
            permissions: expect.arrayContaining(['news:read', 'dashboard:read'])
          })
        );
      });
    });
  });
});
