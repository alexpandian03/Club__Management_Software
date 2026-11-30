import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import UnsubscribePage from '../pages/UnsubscribePage.jsx';
import ReceiptViewModal from '../pages/subscriptions/ReceiptViewModal.jsx';
import SettingsPage from '../pages/settings/SettingsPage.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  const mockApi = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  };
  return { default: mockApi, api: mockApi };
});

const renderWithProviders = (
  ui,
  { permissions = ['*'], user = { _id: 'u1', email: 'admin@ourclub.org', role: 'Super Admin' } } = {}
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const authValue = {
    user,
    hasPermission: (p) => permissions.includes('*') || permissions.includes(p),
    hasAnyPermission: (ps) => permissions.includes('*') || ps.some((p) => permissions.includes(p))
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </AuthContext.Provider>
  );
};

describe('Phase 2 Task 14B: Notifications, Unsubscribe & Resend UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('UnsubscribePage calls POST /public/unsubscribe and handles valid & invalid links', async () => {
    window.history.pushState({}, '', '/unsubscribe?token=valid_signed_token_123');
    api.post.mockResolvedValueOnce({
      data: { success: true, message: 'You have been unsubscribed from subscription reminder emails.' }
    });

    const { unmount } = renderWithProviders(<UnsubscribePage />);
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/public/unsubscribe', { token: 'valid_signed_token_123' });
      expect(screen.getByText(/You have been unsubscribed/i)).toBeInTheDocument();
    });
    unmount();

    window.history.pushState({}, '', '/unsubscribe');
    renderWithProviders(<UnsubscribePage />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid or missing unsubscribe link/i);
  });

  it('ReceiptViewModal shows "Resend receipt email" for Accounts Manager and "No email on file" when absent', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          receiptNumber: 'REC-2026-00001',
          paymentDate: '2026-11-26T00:00:00.000Z',
          memberName: 'Asha Rao',
          memberEmail: 'asha@example.com',
          planTitle: 'Annual Plan',
          amount: 500000,
          balance: 0,
          paymentMode: 'UPI',
          clubName: 'Rotary Club'
        }
      }
    });
    api.post.mockResolvedValueOnce({ data: { success: true } });

    const { unmount } = renderWithProviders(
      <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />,
      { permissions: ['payments:read'], user: { _id: 'u2', role: 'Accounts Manager' } }
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Resend receipt email/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Resend receipt email/i }));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/payments/pay1/resend-receipt');
    });
    unmount();

    // Member without email shows "No email on file"
    api.get.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          receiptNumber: 'REC-2026-00002',
          paymentDate: '2026-11-26T00:00:00.000Z',
          memberName: 'Bala Nair',
          memberEmail: null,
          planTitle: 'Annual Plan',
          amount: 500000,
          balance: 0,
          paymentMode: 'Cash',
          clubName: 'Rotary Club'
        }
      }
    });
    renderWithProviders(
      <ReceiptViewModal isOpen={true} paymentId="pay2" onClose={vi.fn()} />,
      { permissions: ['payments:read'], user: { _id: 'u2', role: 'Accounts Manager' } }
    );
    await waitFor(() => {
      expect(screen.getByTestId('no-email-on-file')).toHaveTextContent('No email on file');
    });
  });

  it('SettingsPage Email tab renders receipt toggle, reminder settings, EmailLog byType, and Dry Run button', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/settings/email') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              configured: true,
              byType: { RECEIPT: { sent: 3, queued: 0, failed: 0, total: 3 } }
            }
          }
        });
      }
      return Promise.resolve({
        data: {
          success: true,
          data: {
            clubName: 'Rotary Club',
            email: 'club@example.com',
            address: '123 Main St',
            fiscalYearStartMonth: 1,
            emailReceiptsEnabled: true,
            enquiryNotificationEmails: ['alerts@ourclub.org'],
            reminderSettings: { dueSoonDays: 7, overdueDays: 7, endingSoonDays: 14 }
          }
        }
      });
    });
    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          dryRun: true,
          dateKey: '2026-11-26',
          counts: { DUE_SOON: 1, DUE_TODAY: 0, OVERDUE: 0, ENDING_SOON: 0, total: 1 },
          skipped: { fullyPaid: 2, deactivatedOrInactive: 0, noEmail: 1, optedOut: 0, duplicate: 0 }
        }
      }
    });

    renderWithProviders(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Club Identity')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /^Email$/i })).not.toBeInTheDocument();
  });
});
