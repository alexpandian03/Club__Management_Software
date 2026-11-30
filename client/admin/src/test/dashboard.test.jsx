import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import api from '../services/api.js';

const renderWithProviders = (
  ui,
  {
    permissions = ['*'],
    roleName = 'Super Admin',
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
    user: { _id: 'u1', email: 'user@club.local', roleName },
    role: { name: roleName },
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
        <AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const fullDashboardData = {
  fiscalYear: '2026-27',
  members: {
    total: 45,
    active: 42,
    newThisFiscalYear: 6
  },
  dues: {
    totalPayable: 42000000, // ₹ 4,20,000.00
    collected: 35000000, // ₹ 3,50,000.00
    outstandingBalance: 7000000, // ₹ 70,000.00
    overdueCount: 3,
    outstandingMembersCount: 3
  },
  recentPayments: [
    {
      _id: 'pay_1',
      receiptNumber: 'REC-2026-27-0001',
      amount: 1000000,
      paymentMode: 'UPI',
      paymentDate: '2026-04-10T00:00:00.000Z',
      isReversed: false,
      member: {
        _id: 'mem_1',
        firstName: 'Rajesh',
        lastName: 'Kumar'
      }
    }
  ],
  recentTransactions: [
    {
      _id: 'tx_1',
      type: 'Income',
      category: 'Project',
      description: 'project donation',
      payerOrPayee: 'Alex',
      amount: 1000000,
      transactionDate: '2026-11-28T00:00:00.000Z',
      isReversal: false
    },
    {
      _id: 'tx_2',
      type: 'Expense',
      category: 'Meeting',
      description: 'Hall booking',
      payerOrPayee: 'Rotary Hall',
      amount: 250000,
      transactionDate: '2026-11-27T00:00:00.000Z',
      isReversal: false
    }
  ],
  finance: {
    totalIncome: 85000000, // ₹ 8,50,000.00
    totalExpenses: 42000000, // ₹ 4,20,000.00
    netBalance: 43000000 // ₹ 4,30,000.00
  },
  activity: {
    upcomingProjects: [
      {
        _id: 'proj_solar_1',
        title: 'Rural Solar Initiative',
        category: 'Community Service',
        startDate: '2026-06-01T00:00:00.000Z',
        status: 'Upcoming',
        venue: 'Village High School'
      }
    ],
    upcomingMeetings: [
      {
        _id: 'meet_regular_1',
        title: 'June Regular Meeting',
        meetingType: 'Regular',
        meetingDate: '2026-06-20T00:00:00.000Z',
        startTime: '18:30',
        endTime: '20:00',
        venue: 'Rotary Center'
      }
    ]
  }
};

describe('Real Dashboard Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all sections for Super Admin with wildcard permission', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: fullDashboardData }
    });

    renderWithProviders(<DashboardPage />, {
      roleName: 'Super Admin',
      permissions: ['*']
    });

    expect(screen.getByText('Dashboard')).toBeInTheDocument();

    await waitFor(() => {
      // Fiscal year subtitle
      expect(screen.getByText('Fiscal year 2026-27')).toBeInTheDocument();

      // 1. Members KPI
      expect(screen.getByText('Active members')).toBeInTheDocument();
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(screen.getByText('6 joined this year')).toBeInTheDocument();

      // 2. Dues KPI
      expect(screen.getByText('Collected')).toBeInTheDocument();
      expect(screen.getByText('₹ 3,50,000')).toBeInTheDocument();
      expect(screen.getByText('Outstanding')).toBeInTheDocument();
      expect(screen.getByText('₹ 70,000')).toBeInTheDocument();
      expect(screen.getByText('Overdue')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();

      // 3. Recent Payments & Income & Expenses cards
      expect(screen.getByText('Recent payments')).toBeInTheDocument();
      expect(screen.getByText('REC-2026-27-0001')).toBeInTheDocument();
      expect(screen.getByText('Rajesh Kumar')).toBeInTheDocument();
      expect(screen.getByText('Income & Expenses')).toBeInTheDocument();
      expect(screen.getByText('project donation')).toBeInTheDocument();

      // Overdue View all link points to /admin/subscriptions
      const viewAllLinks = screen.getAllByRole('link', { name: 'View all' });
      expect(viewAllLinks.some((a) => a.getAttribute('href') === '/admin/subscriptions')).toBe(true);
      expect(viewAllLinks.some((a) => a.getAttribute('href') === '/admin/accounts')).toBe(true);

      // 4. Finance
      expect(screen.getByText('Fiscal Performance')).toBeInTheDocument();
      expect(screen.getByText('₹ 8,50,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 4,30,000')).toBeInTheDocument();

      // 5. Activity
      expect(screen.getByText('Upcoming Projects')).toBeInTheDocument();
      expect(screen.getByText('Rural Solar Initiative')).toBeInTheDocument();
      expect(screen.getByText('Upcoming Meetings')).toBeInTheDocument();
      expect(screen.getByText('June Regular Meeting')).toBeInTheDocument();
    });

    // Super Admin has link buttons to directories
    expect(screen.getByText('View Directory')).toBeInTheDocument();
    expect(screen.getByText('Financial Analytics')).toBeInTheDocument();
  });

  it('renders only dues and finance for Accounts Manager (omits members and activity)', async () => {
    // Backend returns only dues and finance when caller lacks members:read, projects:read, meetings:read
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          fiscalYear: '2026-27',
          dues: fullDashboardData.dues,
          recentPayments: fullDashboardData.recentPayments,
          recentTransactions: fullDashboardData.recentTransactions,
          finance: fullDashboardData.finance
        }
      }
    });

    renderWithProviders(<DashboardPage />, {
      roleName: 'Accounts Manager',
      permissions: [
        'subscriptions:read',
        'subscriptions:manage',
        'payments:read',
        'payments:create',
        'payments:reverse',
        'accounts:read',
        'accounts:manage',
        'dashboard:read'
      ]
    });

    await waitFor(() => {
      // Dues and Finance are present
      expect(screen.getByText('Collected')).toBeInTheDocument();
      expect(screen.getByText('Fiscal Performance')).toBeInTheDocument();
      expect(screen.getByText('Recent payments')).toBeInTheDocument();
      expect(screen.getByText('Income & Expenses')).toBeInTheDocument();
    });

    // Members and Activity must be COMPLETELY absent (zero empty containers)
    expect(screen.queryByText('Active members')).not.toBeInTheDocument();
    expect(screen.queryByText('Upcoming Projects')).not.toBeInTheDocument();
    expect(screen.queryByText('Upcoming Meetings')).not.toBeInTheDocument();
  });

  it('omits finance section for Project Manager even if present in response', async () => {
    // Project Managers are project-scoped; backend omits finance, frontend also suppresses general links
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          fiscalYear: '2026-27',
          activity: fullDashboardData.activity
        }
      }
    });

    renderWithProviders(<DashboardPage />, {
      roleName: 'Project Manager',
      permissions: ['project_expense_create', 'projects:read', 'meetings:read', 'dashboard:read']
    });

    await waitFor(() => {
      expect(screen.getByText('Upcoming Projects')).toBeInTheDocument();
      expect(screen.getByText('Upcoming Meetings')).toBeInTheDocument();
    });

    // Finance and Dues must be absent
    expect(screen.queryByText('Fiscal Performance')).not.toBeInTheDocument();
    expect(screen.queryByText('Collected')).not.toBeInTheDocument();
    expect(screen.queryByText('Active members')).not.toBeInTheDocument();
  });

  it('renders friendly empty state when no sections are returned for a restricted role', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: { fiscalYear: '2026-27' } }
    });

    renderWithProviders(<DashboardPage />, {
      roleName: 'Content Manager',
      permissions: ['pages:read', 'pages:manage', 'news:read', 'news:manage', 'dashboard:read']
    });

    await waitFor(() => {
      expect(screen.getByText('Welcome to the Club Portal')).toBeInTheDocument();
      expect(
        screen.getByText(/Your assigned role does not include permissions for general operational summaries/i)
      ).toBeInTheDocument();
    });

    // Absolutely zero metric containers rendered
    expect(screen.queryByText('Active members')).not.toBeInTheDocument();
    expect(screen.queryByText('Fiscal Performance')).not.toBeInTheDocument();
    expect(screen.queryByText('Collected')).not.toBeInTheDocument();
    expect(screen.queryByText('Upcoming Projects')).not.toBeInTheDocument();
  });
});
