import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import PlansPage from '../pages/subscriptions/PlansPage.jsx';
import PlanFormModal from '../pages/subscriptions/PlanFormModal.jsx';
import SubscriptionsListPage from '../pages/subscriptions/SubscriptionsListPage.jsx';
import AssignPlanModal from '../pages/subscriptions/AssignPlanModal.jsx';
import SubscriptionDetailDrawer from '../pages/subscriptions/SubscriptionDetailDrawer.jsx';
import api from '../services/api.js';

const renderWithProviders = (
  ui,
  {
    permissions = ['subscriptions:read', 'subscriptions:manage', 'payments:read', 'payments:create', 'payments:reverse'],
    role = 'Accounts Manager',
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    })
  } = {}
) => {
  const hasPermission = (perm) => {
    if (!perm) return true;
    if (permissions.includes('*')) return true;
    return permissions.includes(perm);
  };

  const authValue = {
    user: { _id: 'u1', email: 'accounts@club.local' },
    role: { name: role },
    permissions,
    hasPermission,
    hasAnyPermission: (list) => list.some((p) => hasPermission(p)),
    hasAllPermissions: (list) => list.every((p) => hasPermission(p)),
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

const mockPlans = [
  {
    _id: 'p1',
    title: 'Annual Regular 2026-27',
    fiscalYear: '2026-27',
    amountPayable: 1000000, // ₹ 10,000
    startDate: '2026-04-01T00:00:00.000Z',
    endDate: '2027-03-31T23:59:59.000Z',
    cycle: 'Annual',
    description: 'Annual membership fee',
    isActive: true
  },
  {
    _id: 'p2',
    title: 'Lifetime Patron',
    fiscalYear: '2026-27',
    amountPayable: 5000000, // ₹ 50,000
    startDate: '2026-04-01T00:00:00.000Z',
    endDate: '2030-03-31T23:59:59.000Z',
    cycle: 'Custom',
    description: 'Lifetime fee',
    isActive: false
  }
];

const mockSubscriptions = [
  {
    _id: 'sub1',
    member: {
      _id: 'm1',
      firstName: 'Rajesh',
      lastName: 'Sharma',
      phone: '+91 98765 43210',
      status: 'Active'
    },
    title: 'Annual Regular 2026-27',
    fiscalYear: '2026-27',
    amountPayable: 1000000,
    amountPaid: 600000,
    balance: 400000,
    status: 'Partial',
    isOverdue: false,
    dueDate: '2026-06-30T00:00:00.000Z'
  },
  {
    _id: 'sub2',
    member: {
      _id: 'm2',
      firstName: 'Anita',
      lastName: 'Deshmukh',
      phone: '+91 98450 11111',
      status: 'Active'
    },
    title: 'Annual Regular 2026-27',
    fiscalYear: '2026-27',
    amountPayable: 1000000,
    amountPaid: 0,
    balance: 1000000,
    status: 'Pending',
    isOverdue: true,
    dueDate: '2026-05-15T00:00:00.000Z'
  }
];

describe('Subscriptions & Plans Test Suite (Task 10C)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Subscription Plans Management', () => {
    it('renders list of subscription plans with correct currency formatting and active status', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockPlans,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<PlansPage />);

      await waitFor(() => {
        expect(screen.getByText('Annual Regular 2026-27')).toBeInTheDocument();
        expect(screen.getByText('Lifetime Patron')).toBeInTheDocument();
      });

      // Verify Back to Subscriptions link and Create plan button in header
      expect(screen.getByText('Back to Subscriptions').closest('a')).toHaveAttribute('href', '/admin/subscriptions');
      expect(screen.getByRole('button', { name: /Create plan/i })).toBeInTheDocument();

      // Assert Indian currency formatting
      expect(screen.getByText('₹ 10,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 50,000')).toBeInTheDocument();

      // Check Active and Inactive status badges
      expect(screen.getByText('Active')).toBeInTheDocument();
      expect(screen.getByText('Inactive')).toBeInTheDocument();
    });

    it('creates a new subscription plan converting rupees input to integer paise', async () => {
      const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { _id: 'p3' } }
      });

      renderWithProviders(
        <PlanFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      fireEvent.change(screen.getByPlaceholderText('e.g. Annual Regular 2026-27'), {
        target: { value: 'Quarterly Youth 2026' }
      });
      fireEvent.change(screen.getByPlaceholderText('e.g. 2026-27'), {
        target: { value: '2026-27' }
      });
      fireEvent.change(screen.getByPlaceholderText('e.g. 10000'), {
        target: { value: '2500' } // ₹ 2,500 = 250000 paise
      });

      const dateInputs = screen.getAllByDisplayValue('');
      // Find start and end date inputs
      const startDateInput = screen.getByLabelText(/Start Date/i);
      const endDateInput = screen.getByLabelText(/End Date/i);

      fireEvent.change(startDateInput, { target: { value: '2026-04-01' } });
      fireEvent.change(endDateInput, { target: { value: '2026-06-30' } });

      fireEvent.click(screen.getByRole('button', { name: /Create Plan/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/subscription-plans', {
          title: 'Quarterly Youth 2026',
          fiscalYear: '2026-27',
          amountPayable: 250000, // Strictly integer paise
          startDate: '2026-04-01',
          endDate: '2026-06-30',
          cycle: 'Annual',
          description: ''
        });
      });
    });

    it('displays warning note when editing a plan and submits PUT', async () => {
      const putSpy = vi.spyOn(api, 'put').mockResolvedValueOnce({
        data: { success: true, data: mockPlans[0] }
      });

      renderWithProviders(
        <PlanFormModal
          isOpen={true}
          plan={mockPlans[0]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      // Verify the warning note is displayed
      expect(
        screen.getByText(/Editing a plan only affects future subscription assignments/i)
      ).toBeInTheDocument();

      fireEvent.change(screen.getByPlaceholderText('e.g. Annual Regular 2026-27'), {
        target: { value: 'Annual Regular 2026-27 (Revised)' }
      });

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(putSpy).toHaveBeenCalledWith(
          '/subscription-plans/p1',
          expect.objectContaining({
            title: 'Annual Regular 2026-27 (Revised)',
            amountPayable: 1000000
          })
        );
      });
    });

    it('retires a plan by setting isActive: false via confirmation dialog', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockPlans[0]],
          meta: { total: 1, page: 1, limit: 20, totalPages: 1 }
        }
      });
      const putSpy = vi.spyOn(api, 'put').mockResolvedValueOnce({
        data: { success: true, data: { ...mockPlans[0], isActive: false } }
      });

      renderWithProviders(<PlansPage />);

      await waitFor(() => {
        expect(screen.getByText('Annual Regular 2026-27')).toBeInTheDocument();
      });

      // Click Retire button
      fireEvent.click(screen.getByRole('button', { name: /Retire/i }));

      // Confirm dialog appears
      expect(screen.getByText(/Are you sure you want to retire "Annual Regular 2026-27"/i)).toBeInTheDocument();

      // Click confirm in dialog
      fireEvent.click(screen.getByRole('button', { name: /Retire Plan/i }));

      await waitFor(() => {
        expect(putSpy).toHaveBeenCalledWith('/subscription-plans/p1', { isActive: false });
      });
    });
  });

  describe('2. Subscriptions List & Assign Plan Modal', () => {
    it('renders subscriptions list with payable, paid, balance, status badges, and overdue marker', async () => {
      vi.spyOn(api, 'get').mockImplementation((url) => {
        if (url === '/subscription-plans') {
          return Promise.resolve({ data: { success: true, data: mockPlans } });
        }
        if (url === '/subscriptions') {
          return Promise.resolve({
            data: {
              success: true,
              data: mockSubscriptions,
              meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
            }
          });
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      renderWithProviders(<SubscriptionsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Rajesh Sharma')).toBeInTheDocument();
        expect(screen.getByText('Anita Deshmukh')).toBeInTheDocument();
      });

      // Financial figures formatted correctly
      expect(screen.getAllByText('₹ 10,000').length).toBeGreaterThan(0);
      expect(screen.getByText('₹ 6,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 4,000')).toBeInTheDocument();

      // Status badges
      expect(screen.getAllByText('Partial').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Pending').length).toBeGreaterThan(0);

      // Overdue marker on sub2
      expect(screen.getByText('Overdue')).toBeInTheDocument();
    });

    it('loads active members and plans using valid pagination parameters and real server response shape', async () => {
      const getSpy = vi.spyOn(api, 'get').mockImplementation((url, config) => {
        if (url === '/subscription-plans') {
          return Promise.resolve({
            data: {
              success: true,
              data: [mockPlans[0]],
              meta: { total: 1, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        if (url === '/members') {
          return Promise.resolve({
            data: {
              success: true,
              data: [
                { _id: 'm1', firstName: 'Eswer', lastName: 'D', phone: '9943559777', status: 'Active' },
                { _id: 'm2', firstName: 'Rajesh', lastName: 'Kumar', phone: '9876543210', status: 'Active' }
              ],
              meta: { total: 2, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      renderWithProviders(
        <AssignPlanModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      // Verify members call respects max limit constraint (<= 100) and Active status
      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('/members', {
          params: { status: 'Active', limit: 100 }
        });
        expect(getSpy).toHaveBeenCalledWith('/subscription-plans', {
          params: { isActive: 'true', limit: 100 }
        });
      });

      // Verify active members are rendered from the real server response shape
      await waitFor(() => {
        expect(screen.getByText('Eswer D')).toBeInTheDocument();
        expect(screen.getByText('Rajesh Kumar')).toBeInTheDocument();
        expect(screen.getByText('9943559777')).toBeInTheDocument();
      });

      // Test searching filter
      const searchInput = screen.getByPlaceholderText(/Filter members by name or phone/i);
      fireEvent.change(searchInput, { target: { value: 'Eswer' } });

      expect(screen.getByText('Eswer D')).toBeInTheDocument();
      expect(screen.queryByText('Rajesh Kumar')).not.toBeInTheDocument();

      // Test empty search result
      fireEvent.change(searchInput, { target: { value: 'Nonexistent Member' } });
      expect(screen.getByText('No active members match your search.')).toBeInTheDocument();
    });

    it('displays error state when active members API request fails', async () => {
      vi.spyOn(api, 'get').mockImplementation((url) => {
        if (url === '/subscription-plans') {
          return Promise.resolve({
            data: {
              success: true,
              data: [mockPlans[0]],
              meta: { total: 1, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        if (url === '/members') {
          return Promise.reject(new Error('Validation failed: limit must be <= 100'));
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      renderWithProviders(
        <AssignPlanModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      await waitFor(() => {
        expect(
          screen.getByText(/Failed to load active members: Validation failed: limit must be <= 100/i)
        ).toBeInTheDocument();
      });
    });

    it('assigns plan to active members and displays created vs skipped summary', async () => {
      vi.spyOn(api, 'get').mockImplementation((url, config) => {
        if (url === '/subscription-plans') {
          expect(config?.params).toEqual({ isActive: 'true', limit: 100 });
          return Promise.resolve({
            data: {
              success: true,
              data: [mockPlans[0]],
              meta: { total: 1, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        if (url === '/members') {
          expect(config?.params).toEqual({ status: 'Active', limit: 100 });
          return Promise.resolve({
            data: {
              success: true,
              data: [
                { _id: 'm1', firstName: 'Rajesh', lastName: 'Sharma', phone: '+91 98765 43210', status: 'Active' },
                { _id: 'm2', firstName: 'Anita', lastName: 'Deshmukh', phone: '+91 98450 11111', status: 'Active' }
              ],
              meta: { total: 2, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            created: [{ _id: 'sub-new', memberId: 'm1' }],
            skipped: [
              {
                memberId: 'm2',
                name: 'Anita Deshmukh',
                reason: 'Member is already assigned to this subscription plan'
              }
            ]
          }
        }
      });

      renderWithProviders(
        <AssignPlanModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText(/Choose a plan.../i)).toBeInTheDocument();
      });

      // Select plan
      const planSelect = screen.getByRole('combobox');
      fireEvent.change(planSelect, { target: { value: 'p1' } });

      // Click Select All Filtered button
      fireEvent.click(screen.getByRole('button', { name: /Select All Filtered/i }));

      // Submit assignment
      fireEvent.click(screen.getByRole('button', { name: /Assign Plan \(2\)/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/subscriptions', {
          planId: 'p1',
          memberIds: ['m1', 'm2']
        });
      });

      // Verify batch summary displays created count and skipped reason
      await waitFor(() => {
        expect(screen.getByText('Assignment Summary')).toBeInTheDocument();
        expect(screen.getByText(/1 member subscriptions were successfully generated/i)).toBeInTheDocument();
        expect(screen.getByText('Anita Deshmukh')).toBeInTheDocument();
        expect(
          screen.getByText('Member is already assigned to this subscription plan')
        ).toBeInTheDocument();
      });
    });

    it('shows "Manage plans" for users with subscriptions:manage and "View plans" for read-only users', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: [],
          meta: { total: 0, page: 1, limit: 20, totalPages: 1 }
        }
      });

      // 1. Manager with subscriptions:manage
      const { unmount } = renderWithProviders(<SubscriptionsListPage />, {
        permissions: ['subscriptions:read', 'subscriptions:manage']
      });

      const manageBtn = screen.getByRole('button', { name: /Manage plans/i });
      expect(manageBtn).toBeInTheDocument();
      expect(manageBtn.closest('a')).toHaveAttribute('href', '/admin/subscriptions/plans');
      expect(screen.getByRole('button', { name: /Assign Plan/i })).toBeInTheDocument();

      unmount();

      // 2. Read-only user with subscriptions:read only
      renderWithProviders(<SubscriptionsListPage />, {
        permissions: ['subscriptions:read']
      });

      const viewBtn = screen.getByRole('button', { name: /View plans/i });
      expect(viewBtn).toBeInTheDocument();
      expect(viewBtn.closest('a')).toHaveAttribute('href', '/admin/subscriptions/plans');
      expect(screen.queryByRole('button', { name: /Assign Plan/i })).not.toBeInTheDocument();
    });

    it('shows "No plans yet. Create a plan first." with working link when active plans are empty and keeps assign disabled', async () => {
      vi.spyOn(api, 'get').mockImplementation((url) => {
        if (url === '/subscription-plans') {
          return Promise.resolve({
            data: {
              success: true,
              data: [], // No active plans
              meta: { total: 0, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        if (url === '/members') {
          return Promise.resolve({
            data: {
              success: true,
              data: [
                { _id: 'm1', firstName: 'Eswer', lastName: 'D', phone: '9943559777', status: 'Active' }
              ],
              meta: { total: 1, page: 1, limit: 100, totalPages: 1 }
            }
          });
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      renderWithProviders(
        <AssignPlanModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      // Verify empty-plan helper text and working link appear
      await waitFor(() => {
        expect(screen.getByText(/No plans yet\./i)).toBeInTheDocument();
      });

      const createPlanLink = screen.getByRole('link', { name: /Create a plan first\./i });
      expect(createPlanLink).toBeInTheDocument();
      expect(createPlanLink).toHaveAttribute('href', '/admin/subscriptions/plans');

      // Verify Assign Plan button remains disabled
      const assignBtn = screen.getByRole('button', { name: /Assign Plan \(0\)/i });
      expect(assignBtn).toBeDisabled();
    });
  });

  describe('3. Subscription Detail Drawer', () => {
    it('renders commitment summary and payment history with reversed voucher badge', async () => {
      const mockDetail = {
        ...mockSubscriptions[0],
        payments: [
          {
            _id: 'pay1',
            receiptNumber: 'REC-2026-00001',
            paymentDate: '2026-05-10T10:00:00.000Z',
            amount: 400000,
            paymentMode: 'UPI',
            referenceNumber: 'UPI-12345',
            reversed: false
          },
          {
            _id: 'pay2',
            receiptNumber: 'REC-2026-00002',
            paymentDate: '2026-05-15T10:00:00.000Z',
            amount: 200000,
            paymentMode: 'Cheque',
            referenceNumber: 'CHQ-001',
            reversed: true,
            reversal: {
              reversalVoucherNumber: 'REV-2026-00001',
              reversalDate: '2026-05-16T10:00:00.000Z',
              reason: 'Cheque bounced'
            }
          }
        ]
      };

      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockDetail }
      });

      renderWithProviders(
        <SubscriptionDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          subscriptionId="sub1"
        />
      );

      await waitFor(() => {
        expect(screen.getByText('Rajesh Sharma')).toBeInTheDocument();
      });

      // Summary checks
      expect(screen.getByText('REC-2026-00001')).toBeInTheDocument();
      expect(screen.getByText('REC-2026-00002')).toBeInTheDocument();

      // Reversed voucher badge
      expect(screen.getByText('REV-2026-00001')).toBeInTheDocument();
    });
  });
});
