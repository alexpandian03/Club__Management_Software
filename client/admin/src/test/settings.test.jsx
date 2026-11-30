import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import SettingsPage from '../pages/settings/SettingsPage.jsx';
import api from '../services/api.js';

const mockSettings = {
  clubName: 'Rotary Club of Greater Heritage',
  logoUrl: 'https://res.cloudinary.com/test/image/upload/v1/logo.png',
  charterNumber: 'CHARTER-778899',
  email: 'info@ourclub.org',
  phone: '+91 80 2345 6789',
  address: '123 Civic Center Road, Bangalore - 560001',
  contactPerson: 'Secretary Swaminathan',
  officeInfo: 'Open Mon-Fri 10:00 to 17:00',
  websiteUrl: 'https://ourclub.org',
  googleMapsUrl: 'https://maps.google.com/embed',
  socialLinks: {
    facebook: 'https://facebook.com/ourclub',
    instagram: 'https://instagram.com/ourclub',
    linkedin: '',
    youtube: '',
    twitter: ''
  },
  fiscalYearStartMonth: 1,
  bankDetails: {
    accountName: 'Rotary Club Trust',
    accountNumber: '987654321012',
    bankName: 'State Bank of India',
    ifscCode: 'SBIN0001234',
    branch: 'Indiranagar'
  }
};

const renderWithProviders = (
  ui,
  {
    permissions = ['settings:read', 'settings:update'],
    role = 'Club Admin',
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
    user: { _id: 'u1', email: 'admin@club.local' },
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

describe('Club Settings Screen Suite (Task 10B)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders settings fields with fetched data', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSettings }
    });

    renderWithProviders(<SettingsPage />);

    expect(await screen.findByDisplayValue('Rotary Club of Greater Heritage')).toBeInTheDocument();
    expect(screen.getByDisplayValue('CHARTER-778899')).toBeInTheDocument();
  });

  it('displays read-only view without Save button when user lacks settings:update', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSettings }
    });

    renderWithProviders(<SettingsPage />, {
      role: 'Content Manager',
      permissions: ['settings:read']
    });

    await screen.findByDisplayValue('Rotary Club of Greater Heritage');

    // Read-only indicator banner
    expect(screen.getByText(/You have permission to view club settings/i)).toBeInTheDocument();

    // No Save button
    expect(screen.queryByRole('button', { name: /Save Changes/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save Configuration/i })).not.toBeInTheDocument();

    // Inputs are disabled
    const clubNameInput = screen.getByDisplayValue('Rotary Club of Greater Heritage');
    expect(clubNameInput).toBeDisabled();
  });

  it('hides sensitive Bank Details section completely for users without settings:update', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSettings }
    });

    renderWithProviders(<SettingsPage />, {
      role: 'Content Manager',
      permissions: ['settings:read'] // no settings:update
    });

    await screen.findByDisplayValue('Rotary Club of Greater Heritage');

    expect(screen.queryByRole('button', { name: /Bank Details/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Official Club Bank Details/i)).not.toBeInTheDocument();
  });

  it('shows Bank Details with masked account number and reveal toggle for users with settings:update', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSettings }
    });

    renderWithProviders(<SettingsPage />, {
      permissions: ['settings:read', 'settings:update']
    });

    await screen.findByDisplayValue('Rotary Club of Greater Heritage');

    // Navigate to Bank Details tab
    const bankTab = screen.getByRole('button', { name: /Bank Details/i });
    fireEvent.click(bankTab);

    expect(await screen.findByText(/Official Club Bank Details/i)).toBeInTheDocument();

    // Account number input exists with password type (masked)
    const accNumberInput = screen.getByPlaceholderText('Account Number');
    expect(accNumberInput).toHaveAttribute('type', 'password');

    // Click Reveal
    const revealBtn = screen.getByRole('button', { name: /Reveal Account/i });
    fireEvent.click(revealBtn);

    expect(accNumberInput).toHaveAttribute('type', 'text');

    // Click Mask
    const maskBtn = screen.getByRole('button', { name: /Mask Account/i });
    fireEvent.click(maskBtn);

    expect(accNumberInput).toHaveAttribute('type', 'password');
  });

  it('handles 422 FISCAL_YEAR_LOCKED when attempting to change start month after payments exist', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSettings }
    });

    vi.spyOn(api, 'put').mockRejectedValueOnce({
      status: 422,
      code: 'FISCAL_YEAR_LOCKED',
      message: 'Fiscal year start month cannot be changed once payments have been recorded.'
    });

    renderWithProviders(<SettingsPage />, {
      permissions: ['settings:read', 'settings:update']
    });

    await screen.findByDisplayValue('Rotary Club of Greater Heritage');

    // Go to Financial Year tab
    fireEvent.click(screen.getByRole('button', { name: /Financial Year/i }));

    const monthSelect = screen.getByLabelText(/Fiscal Year Start Month/i);
    fireEvent.change(monthSelect, { target: { value: '4' } });

    // Submit save
    const saveBtn = screen.getByRole('button', { name: /Save Changes/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      // Input becomes disabled upon FISCAL_YEAR_LOCKED
      expect(monthSelect).toBeDisabled();
    });
  });
});
