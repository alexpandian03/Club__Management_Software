import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import AccountsSummaryPage from '../pages/accounts/AccountsSummaryPage.jsx';
import api from '../services/api.js';

const renderWithProviders = (
  ui,
  {
    permissions = ['accounts:read'],
    roleName = 'Accounts Manager',
    initialEntries = ['/admin/accounts/summary'],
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
    user: { _id: 'u1', email: 'accounts@club.local', roleName },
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
      <MemoryRouter initialEntries={initialEntries}>
        <AuthContext.Provider value={authValue}>
          <ToastProvider>{ui}</ToastProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const mockSummarySurplus = {
  totalIncome: 125000000, // ₹ 12,50,000.00
  totalExpenses: 84000000, // ₹ 8,40,000.00
  netBalance: 41000000, // ₹ 4,10,000.00
  incomeByCategory: {
    Subscription: 50000000,
    Donation: 75000000
  },
  expensesByCategory: {
    Project: 60000000,
    'Event & Administration': 24000000
  },
  projectWise: [
    {
      projectId: 'proj_solar_1',
      projectTitle: 'Rural Solar Initiative',
      income: 10000000,
      expense: 60000000,
      net: -50000000 // Deficit: - ₹ 5,00,000.00
    }
  ]
};

const mockSummaryDeficit = {
  totalIncome: 30000000, // ₹ 3,00,000.00
  totalExpenses: 55000000, // ₹ 5,50,000.00
  netBalance: -25000000, // Deficit: - ₹ 2,50,000.00
  incomeByCategory: {
    Donation: 30000000
  },
  expensesByCategory: {
    Project: 55000000
  },
  projectWise: [
    {
      projectId: 'proj_park_1',
      projectTitle: 'Children Park Renovation',
      income: 0,
      expense: 55000000,
      net: -55000000
    }
  ]
};

describe('Accounts Summary Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders summary cards with surplus and category percentages', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSummarySurplus }
    });

    renderWithProviders(<AccountsSummaryPage />);

    expect(screen.getByText('Financial Summary & Analytics')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText('₹ 12,50,000').length).toBe(2);
      expect(screen.getAllByText('₹ 8,40,000').length).toBe(2);
      expect(screen.getByText('₹ 4,10,000')).toBeInTheDocument();
    });

    expect(screen.getByText('Net Surplus')).toBeInTheDocument();

    // Verify categories rendered
    expect(screen.getByText('Subscription')).toBeInTheDocument();
    expect(screen.getByText('Donation')).toBeInTheDocument();
    expect(screen.getByText('Event & Administration')).toBeInTheDocument();

    // Verify project-wise performance table
    expect(screen.getByText('Rural Solar Initiative')).toBeInTheDocument();
    expect(screen.getByText('- ₹ 5,00,000')).toBeInTheDocument();
    expect(screen.getByText('Deficit')).toBeInTheDocument();
  });

  it('renders negative net balance cleanly with minus sign and Net Deficit label', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSummaryDeficit }
    });

    renderWithProviders(<AccountsSummaryPage />);

    await waitFor(() => {
      expect(screen.getByText('Net Deficit')).toBeInTheDocument();
      // Formatted as - ₹ 2,50,000
      expect(screen.getByText('- ₹ 2,50,000')).toBeInTheDocument();
    });
  });

  it('allows switching reporting period presets and shows custom date inputs', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: mockSummarySurplus }
    });

    renderWithProviders(<AccountsSummaryPage />);

    // Default preset is current_fy (sends empty params)
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/accounts/summary', { params: {} });
    });

    // Select Custom
    const presetSelect = screen.getByRole('combobox');
    fireEvent.change(presetSelect, { target: { value: 'custom' } });

    // Custom from and to date inputs should appear
    expect(screen.getByPlaceholderText('From Date')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('To Date')).toBeInTheDocument();
  });

  it('blocks Project Managers with 403 Forbidden', () => {
    renderWithProviders(<AccountsSummaryPage />, {
      roleName: 'Project Manager',
      permissions: ['project_expense_create']
    });

    expect(screen.getByText('Access Denied (403)')).toBeInTheDocument();
    expect(screen.getByText(/Required permission: accounts:read/i)).toBeInTheDocument();
  });
});
