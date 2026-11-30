import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import DataTable from '../components/common/DataTable.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import { getHumanErrorMessage } from '../utils/errorMapping.js';
import SubscriptionsListPage from '../pages/subscriptions/SubscriptionsListPage.jsx';
import AssignPlanModal from '../pages/subscriptions/AssignPlanModal.jsx';
import ProjectFormModal from '../pages/projects/ProjectFormModal.jsx';
import AttendanceChecklistModal from '../pages/meetings/AttendanceChecklistModal.jsx';
import TransactionFormModal from '../pages/accounts/TransactionFormModal.jsx';
import UserCreateModal from '../pages/users/UserCreateModal.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  const mockApi = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  };
  return {
    default: mockApi,
    api: mockApi
  };
});

describe('Task 13B: Visual, Usability & Cross-Screen Verification Suite', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const renderWithProviders = (
    ui,
    {
      permissions = ['*'],
      roleName = 'Super Admin',
      user = { _id: 'u1', email: 'admin@rotary.org', roleName }
    } = {}
  ) => {
    const hasPermission = (p) => {
      if (Array.isArray(p)) return p.some((perm) => hasPermission(perm));
      if (permissions.includes('*')) return true;
      return permissions.includes(p);
    };

    const authValue = {
      user,
      role: { name: roleName },
      permissions,
      hasPermission,
      hasAnyPermission: hasPermission,
      isAuthenticated: true,
      isLoading: false
    };

    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthContext.Provider value={authValue}>
            <ToastProvider>{ui}</ToastProvider>
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  describe('1. Plans Button per Permission (Usability Fix a)', () => {
    it('shows "Manage plans" for users with subscriptions:manage', async () => {
      api.get.mockResolvedValue({
        data: {
          success: true,
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 1 }
        }
      });

      renderWithProviders(<SubscriptionsListPage />, {
        permissions: ['subscriptions:read', 'subscriptions:manage'],
        roleName: 'Club Admin'
      });

      expect(await screen.findByRole('button', { name: /Manage plans/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /View plans/i })).not.toBeInTheDocument();
    });

    it('shows "View plans" for read-only users with subscriptions:read', async () => {
      api.get.mockResolvedValue({
        data: {
          success: true,
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 1 }
        }
      });

      renderWithProviders(<SubscriptionsListPage />, {
        permissions: ['subscriptions:read'],
        roleName: 'Accounts Manager'
      });

      expect(await screen.findByRole('button', { name: /View plans/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Manage plans/i })).not.toBeInTheDocument();
    });
  });

  describe('2. Empty Prerequisite Helpers & Working Links (Usability Fix b)', () => {
    it('AssignPlanModal shows helper with link when active plans list is empty, and keep Assign disabled', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/subscription-plans') {
          return Promise.resolve({ data: { success: true, data: [] } });
        }
        if (url === '/members') {
          return Promise.resolve({ data: { success: true, data: [{ _id: 'm1', firstName: 'Ravi', lastName: 'Kumar' }] } });
        }
        return Promise.resolve({ data: { success: true, data: [] } });
      });

      renderWithProviders(
        <AssignPlanModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText(/No plans yet\./i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Create a plan first\./i })).toBeInTheDocument();
      });

      const assignBtn = screen.getByRole('button', { name: /Assign Plan/i });
      expect(assignBtn).toBeDisabled();
    });

    it('ProjectFormModal shows helper with link when active members list is empty', async () => {
      api.get.mockResolvedValueOnce({
        data: { success: true, data: [] }
      });

      renderWithProviders(
        <ProjectFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText(/No active members found\./i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Register a member first\./i })).toBeInTheDocument();
      });
    });

    it('AttendanceChecklistModal shows helper with link when roster is empty', async () => {
      api.get.mockResolvedValueOnce({
        data: { success: true, data: [] }
      });

      const mockMeeting = {
        _id: 'meet-1',
        title: 'Weekly Fellowship Meeting',
        attendance: []
      };

      renderWithProviders(
        <AttendanceChecklistModal
          isOpen={true}
          meeting={mockMeeting}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText(/No active members in roster\./i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Register a member first\./i })).toBeInTheDocument();
      });
    });

    it('TransactionFormModal shows helper with link when project category selected but no projects exist', async () => {
      api.get.mockImplementation((url) => {
        if (url === '/projects') {
          return Promise.resolve({ data: { success: true, data: [] } });
        }
        return Promise.resolve({ data: { success: true, data: [] } });
      });

      renderWithProviders(
        <TransactionFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Category/i)).toBeInTheDocument();
      });

      // Switch to an Expense with Project category
      fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'Project' } });

      await waitFor(() => {
        expect(screen.getByText(/No projects found\./i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Create a project first\./i })).toBeInTheDocument();
      });
    });
  });

  describe('3. No-Results vs Nothing-Created-Yet States (Usability Fix f)', () => {
    const columns = [
      { header: 'Title', accessor: 'title' },
      { header: 'Amount', accessor: 'amount' }
    ];

    it('renders instructional "nothing created yet" state when table is unfiltered', () => {
      render(
        <DataTable
          columns={columns}
          data={[]}
          isFiltered={false}
          emptyMessage="No payments yet."
          emptySubtext="Record the first payment from a subscription."
        />
      );

      expect(screen.getByText('No payments yet.')).toBeInTheDocument();
      expect(screen.getByText('Record the first payment from a subscription.')).toBeInTheDocument();
      expect(screen.queryByText('Clear filters')).not.toBeInTheDocument();
    });

    it('renders distinct "no matching records found" state with Clear Filters button when search/filter active', () => {
      const handleClear = vi.fn();
      render(
        <DataTable
          columns={columns}
          data={[]}
          isFiltered={true}
          noResultsMessage="No payments match your filter."
          noResultsSubtext="Try adjusting your keyword or date range."
          onClearFilters={handleClear}
        />
      );

      expect(screen.getByText('No payments match your filter.')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your keyword or date range.')).toBeInTheDocument();

      const clearBtn = screen.getByRole('button', { name: /Clear filters/i });
      expect(clearBtn).toBeInTheDocument();

      fireEvent.click(clearBtn);
      expect(handleClear).toHaveBeenCalledTimes(1);
    });
  });

  describe('4. Plain-Language Error Mapping & Support Codes (Usability Fix g)', () => {
    it('maps technical errors to plain English messages while keeping code accessible', () => {
      const mapped500 = getHumanErrorMessage('INTERNAL_SERVER_ERROR');
      expect(mapped500.humanMessage).toBe('Something went wrong on our end. Please try again in a moment.');
      expect(mapped500.code).toBe('INTERNAL_SERVER_ERROR');

      const mappedOverpayment = getHumanErrorMessage({ code: 'OVERPAYMENT', message: 'Raw error message' });
      expect(mappedOverpayment.humanMessage).toBe(
        'Payment amount exceeds the remaining outstanding balance on this subscription.'
      );
      expect(mappedOverpayment.code).toBe('OVERPAYMENT');

      const mappedNetwork = getHumanErrorMessage(new Error('Network Error'));
      expect(mappedNetwork.humanMessage).toBe('Unable to connect to the server. Please check your network connection.');
      expect(mappedNetwork.code).toBe('NETWORK_ERROR');
    });

    it('ErrorState renders plain message and small grey support code', () => {
      render(
        <ErrorState
          title="Payment Processing Failed"
          error={{ code: 'PAYMENT_ALREADY_REVERSED' }}
        />
      );

      expect(screen.getByText('Payment Processing Failed')).toBeInTheDocument();
      expect(
        screen.getByText('This payment has already been reversed and cannot be reversed again.')
      ).toBeInTheDocument();
      expect(screen.getByText('Code: PAYMENT_ALREADY_REVERSED')).toBeInTheDocument();
    });
  });

  describe('5. Create User Role Select with No Default (Usability Fix d)', () => {
    it('starts with empty "Select a role" option, requires role selection, and omits forced-change wording', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: [{ _id: 'm1', firstName: 'Anita', lastName: 'Deshmukh' }]
        }
      });

      const mockRoles = [
        { _id: 'r1', name: 'Super Admin', isSystemRole: true },
        { _id: 'r2', name: 'Club Admin', isSystemRole: true }
      ];

      renderWithProviders(
        <UserCreateModal
          isOpen={true}
          onClose={vi.fn()}
          roles={mockRoles}
          onSuccess={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
      });

      // Role select starts with "Select a role" and empty value
      const roleSelect = screen.getByLabelText(/Assigned Role/i);
      expect(roleSelect).toHaveValue('');
      expect(screen.getByRole('option', { name: 'Select a role' })).toBeInTheDocument();

      // No forced-change or temporary password wording
      expect(screen.queryByText(/must change password/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/temporary password/i)).not.toBeInTheDocument();

      // Form validation requires role
      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'user@example.org' } });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'SecurePass!234' } });

      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      await waitFor(() => {
        expect(screen.getByText('A role assignment is required.')).toBeInTheDocument();
      });
    });
  });
});
