import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import PaymentsListPage from '../pages/payments/PaymentsListPage.jsx';
import RecordPaymentModal from '../pages/subscriptions/RecordPaymentModal.jsx';
import ReversePaymentModal from '../pages/subscriptions/ReversePaymentModal.jsx';
import ReceiptViewModal from '../pages/subscriptions/ReceiptViewModal.jsx';
import SubscriptionDetailDrawer from '../pages/subscriptions/SubscriptionDetailDrawer.jsx';
import MemberDetailDrawer from '../pages/members/MemberDetailDrawer.jsx';
import RequirePermission from '../components/guards/RequirePermission.jsx';
import ForbiddenPage from '../pages/ForbiddenPage.jsx';
import api from '../services/api.js';

const renderWithProviders = (
  ui,
  {
    permissions = ['subscriptions:read', 'subscriptions:manage', 'payments:read', 'payments:create', 'payments:reverse'],
    role = 'Accounts Manager',
    initialEntries = ['/'],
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
      <MemoryRouter initialEntries={initialEntries}>
        <AuthContext.Provider value={authValue}>
          <ToastProvider>{ui}</ToastProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const mockPayments = [
  {
    _id: 'pay1',
    receiptNumber: 'REC-2026-00042',
    paymentDate: '2026-11-17T10:00:00.000Z',
    memberId: {
      _id: 'm1',
      firstName: 'Arvind',
      lastName: 'Swaminathan'
    },
    subscriptionId: {
      _id: 'sub1',
      title: 'Annual Regular 2026-27'
    },
    amount: 400000, // ₹ 4,000
    paymentMode: 'Bank Transfer',
    referenceNumber: 'NEFT-889900',
    reversed: false
  },
  {
    _id: 'pay2',
    receiptNumber: 'REC-2026-00043',
    paymentDate: '2026-11-18T10:00:00.000Z',
    memberId: {
      _id: 'm2',
      firstName: 'Anita',
      lastName: 'Deshmukh'
    },
    subscriptionId: {
      _id: 'sub2',
      title: 'Annual Regular 2026-27'
    },
    amount: 250000, // ₹ 2,500
    paymentMode: 'UPI',
    referenceNumber: 'UPI-112233',
    reversed: true,
    reversal: {
      reversalVoucherNumber: 'REV-2026-00015',
      reversalDate: '2026-11-19T10:00:00.000Z',
      reason: 'Signature mismatch on cheque'
    }
  }
];

describe('Payments & Receipts Suite (Task 10C)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Payments List Page', () => {
    it('renders all payments with receipt number, member name, amount, and reversed badge', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockPayments,
          meta: { total: 2, page: 1, limit: 25, totalPages: 1 }
        }
      });

      renderWithProviders(<PaymentsListPage />);

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
        expect(screen.getByText('REC-2026-00043')).toBeInTheDocument();
      });

      expect(screen.getByText('Arvind Swaminathan')).toBeInTheDocument();
      expect(screen.getByText('Anita Deshmukh')).toBeInTheDocument();
      expect(screen.getByText('₹ 4,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 2,500')).toBeInTheDocument();

      // Reversed status badge and voucher check
      expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Reversed').length).toBeGreaterThan(0);
      expect(screen.getByText('REV-2026-00015')).toBeInTheDocument();
    });

    it('filters payments by payment mode', async () => {
      const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockPayments[0]],
          meta: { total: 1, page: 1, limit: 25, totalPages: 1 }
        }
      });

      renderWithProviders(<PaymentsListPage />);

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      getSpy.mockResolvedValueOnce({
        data: {
          success: true,
          data: [mockPayments[0]],
          meta: { total: 1, page: 1, limit: 25, totalPages: 1 }
        }
      });

      const [modeSelect] = screen.getAllByRole('combobox');
      fireEvent.change(modeSelect, { target: { value: 'Bank Transfer' } });

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith('/payments', {
          params: { page: 1, limit: 25, paymentMode: 'Bank Transfer' }
        });
      });
    });

    it('filters payments by status (All, Active, Reversed)', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockPayments,
          meta: { total: 2, page: 1, limit: 25, totalPages: 1 }
        }
      });

      renderWithProviders(<PaymentsListPage />);

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
        expect(screen.getByText('REC-2026-00043')).toBeInTheDocument();
      });

      const selects = screen.getAllByRole('combobox');
      const statusSelect = selects[1];

      // Filter by Active
      fireEvent.change(statusSelect, { target: { value: 'active' } });
      expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      expect(screen.queryByText('REC-2026-00043')).not.toBeInTheDocument();

      // Filter by Reversed
      fireEvent.change(statusSelect, { target: { value: 'reversed' } });
      expect(screen.queryByText('REC-2026-00042')).not.toBeInTheDocument();
      expect(screen.getByText('REC-2026-00043')).toBeInTheDocument();

      // Filter by All Statuses
      fireEvent.change(statusSelect, { target: { value: '' } });
      expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      expect(screen.getByText('REC-2026-00043')).toBeInTheDocument();
    });

    it('shows Reverse button for unreversed payments when user has payments:reverse', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockPayments,
          meta: { total: 2, page: 1, limit: 25, totalPages: 1 }
        }
      });

      renderWithProviders(<PaymentsListPage />, {
        role: 'Super Admin',
        permissions: ['*']
      });

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      // Reverse button is rendered for unreversed payment (pay1)
      const reverseBtn = screen.getByTitle('Reverse Payment');
      expect(reverseBtn).toBeInTheDocument();
      fireEvent.click(reverseBtn);

      // Opens ReversePaymentModal
      expect(screen.getByText('Reverse Member Payment')).toBeInTheDocument();
      expect(screen.getByText(/Warning: This financial reversal cannot be undone/i)).toBeInTheDocument();
    });
  });

  describe('2. Record Payment Validations & Atomic Guard', () => {
    const mockSubscription = {
      _id: 'sub1',
      title: 'Annual Regular 2026-27',
      amountPayable: 1000000, // ₹ 10,000
      amountPaid: 600000, // ₹ 6,000
      balance: 400000, // ₹ 4,000
      status: 'Partial'
    };

    it('displays live remaining balance preview calculated from integer paise', async () => {
      renderWithProviders(
        <RecordPaymentModal
          isOpen={true}
          subscription={mockSubscription}
          onClose={vi.fn()}
        />
      );

      // Current balance should be ₹ 4,000
      expect(screen.getAllByText('₹ 4,000').length).toBeGreaterThan(0);

      // Enter payment amount of ₹ 1,500
      const amountInput = screen.getByPlaceholderText('e.g. 5000 or 5000.50');
      fireEvent.change(amountInput, { target: { value: '1500' } });

      // Live remaining balance should now preview ₹ 2,500
      await waitFor(() => {
        expect(screen.getByText('₹ 2,500')).toBeInTheDocument();
      });
    });

    it('blocks client submission when entered amount exceeds outstanding balance', async () => {
      const postSpy = vi.spyOn(api, 'post');

      renderWithProviders(
        <RecordPaymentModal
          isOpen={true}
          subscription={mockSubscription}
          onClose={vi.fn()}
        />
      );

      const amountInput = screen.getByPlaceholderText('e.g. 5000 or 5000.50');
      // Balance is 4000, enter 5000
      fireEvent.change(amountInput, { target: { value: '5000' } });

      // Should show overpayment error message
      expect(
        screen.getByText(/Amount exceeds remaining balance \(₹ 4,000\)/i)
      ).toBeInTheDocument();

      // Submit button should be disabled
      const submitBtn = screen.getByRole('button', { name: /Submit Payment/i });
      expect(submitBtn).toBeDisabled();
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('handles server 422 OVERPAYMENT gracefully and triggers subscription refresh', async () => {
      const refreshSpy = vi.fn();
      const overpaymentError = new Error('Payment amount exceeds remaining subscription balance');
      overpaymentError.code = 'OVERPAYMENT';
      overpaymentError.statusCode = 422;

      vi.spyOn(api, 'post').mockRejectedValueOnce(overpaymentError);

      renderWithProviders(
        <RecordPaymentModal
          isOpen={true}
          subscription={mockSubscription}
          onClose={vi.fn()}
          onSuccess={refreshSpy}
        />
      );

      const amountInput = screen.getByPlaceholderText('e.g. 5000 or 5000.50');
      fireEvent.change(amountInput, { target: { value: '4000' } });

      fireEvent.click(screen.getByRole('button', { name: /Submit Payment/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/Payment amount exceeds current balance. The balance has been updated./i)
        ).toBeInTheDocument();
      });

      expect(refreshSpy).toHaveBeenCalled();
    });

    it('submits payment in integer paise and displays success view with receipt number', async () => {
      const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            receiptNumber: 'REC-2026-00042',
            amount: 400000,
            paymentDate: '2026-11-17T10:00:00.000Z',
            balance: 0,
            subscriptionStatus: 'Active'
          }
        }
      });

      renderWithProviders(
        <RecordPaymentModal
          isOpen={true}
          subscription={mockSubscription}
          onClose={vi.fn()}
          onPrintReceipt={vi.fn()}
        />
      );

      const amountInput = screen.getByPlaceholderText('e.g. 5000 or 5000.50');
      fireEvent.change(amountInput, { target: { value: '4000' } });

      fireEvent.click(screen.getByRole('button', { name: /Submit Payment/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/subscriptions/sub1/payments', {
          amount: 400000, // Strictly integer paise
          paymentDate: expect.any(String),
          paymentMode: 'UPI',
          referenceNumber: '',
          notes: ''
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Receipt: REC-2026-00042')).toBeInTheDocument();
        expect(screen.getByText('Print Receipt')).toBeInTheDocument();
      });
    });
  });

  describe('3. Reverse Payment', () => {
    it('requires a reversal reason and posts to /api/v1/payments/:id/reverse', async () => {
      const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            reversalVoucherNumber: 'REV-2026-00015',
            reversalDate: '2026-11-17T10:30:00.000Z',
            newSubscriptionStatus: 'Partial'
          }
        }
      });

      renderWithProviders(
        <ReversePaymentModal
          isOpen={true}
          payment={mockPayments[0]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      // Warning message displayed
      expect(screen.getByText(/Warning: This financial reversal cannot be undone/i)).toBeInTheDocument();

      const reasonInput = screen.getByPlaceholderText(/Cheque bounced due to signature mismatch/i);
      fireEvent.change(reasonInput, { target: { value: 'Cheque bounced due to signature mismatch' } });

      fireEvent.click(screen.getByRole('button', { name: /Confirm Reversal/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/payments/pay1/reverse', {
          reason: 'Cheque bounced due to signature mismatch'
        });
      });
    });

    it('handles 422 PAYMENT_ALREADY_REVERSED error', async () => {
      const err = new Error('Payment has already been reversed');
      err.code = 'PAYMENT_ALREADY_REVERSED';
      err.statusCode = 422;
      vi.spyOn(api, 'post').mockRejectedValueOnce(err);

      renderWithProviders(
        <ReversePaymentModal
          isOpen={true}
          payment={mockPayments[0]}
          onClose={vi.fn()}
        />
      );

      const reasonInput = screen.getByPlaceholderText(/Cheque bounced due to signature mismatch/i);
      fireEvent.change(reasonInput, { target: { value: 'Duplicate reversal attempt' } });

      fireEvent.click(screen.getByRole('button', { name: /Confirm Reversal/i }));

      await waitFor(() => {
        expect(
          screen.getAllByText(/This payment has already been reversed/i).length
        ).toBeGreaterThan(0);
      });
    });
  });

  describe('4. Printable Receipt View & Zero Bank Details Leakage', () => {
    const mockReceipt = {
      receiptNumber: 'REC-2026-00042',
      date: '2026-11-17T10:00:00.000Z',
      amount: 400000,
      paymentMode: 'Bank Transfer',
      referenceNumber: 'NEFT-889900',
      notes: 'Quarter 3 installment',
      balance: 0,
      member: {
        _id: 'm1',
        name: 'Arvind Swaminathan',
        phone: '+91 98450 12345',
        email: 'arvind@example.org'
      },
      planTitle: 'Annual Regular 2026-27',
      recordedBy: {
        _id: 'u1',
        name: 'Treasurer User'
      },
      club: {
        name: 'Rotary Club of Greater Heritage',
        address: '123 Civic Center Road, Bangalore - 560001',
        phone: '+91 98765 43210',
        email: 'info@ourclub.org',
        logoUrl: 'https://res.cloudinary.com/club/logo.png',
        tagline: 'Service Above Self'
      },
      reversed: false
    };

    it('renders printable receipt with amount in figures and words, and NO bank account details', async () => {
      const originalTitle = document.title;
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockReceipt }
      });

      renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText('Rotary Club of Greater Heritage')).toBeInTheDocument();
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      // Amount in figures
      expect(screen.getAllByText('₹ 4,000').length).toBeGreaterThan(0);

      // Amount in words
      expect(screen.getByText(/Rupees Four Thousand Only/i)).toBeInTheDocument();

      // INVARIANT: Club bank account details must NEVER appear on member receipts
      expect(screen.queryByText(/Account Number/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/IFSC/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Bank Branch/i)).not.toBeInTheDocument();

      // Print button sets document.title to receipt number and triggers window.print
      const printBtn = screen.getByRole('button', { name: /Print Receipt/i });
      fireEvent.click(printBtn);
      expect(document.title).toBe('REC-2026-00042');
      expect(window.print).toHaveBeenCalled();

      // Restores document.title on afterprint
      window.dispatchEvent(new Event('afterprint'));
      expect(document.title).toBe(originalTitle);
    });

    it('renders receipt for a partially paid subscription showing remaining balance', async () => {
      const partialReceipt = {
        ...mockReceipt,
        amount: 400000,
        balance: 600000 // Remaining balance ₹ 6,000
      };

      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: partialReceipt }
      });

      renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      expect(screen.getByText('Remaining Balance After This Payment')).toBeInTheDocument();
      expect(screen.getByText('₹ 6,000')).toBeInTheDocument();
    });

    it('displays prominent REVERSED banner with voucher number when payment is reversed', async () => {
      const reversedReceipt = {
        ...mockReceipt,
        reversed: true,
        reversalVoucherNumber: 'REV-2026-00015',
        reversalDate: '2026-11-18T10:00:00.000Z',
        reversalReason: 'Cheque bounced'
      };

      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: reversedReceipt }
      });

      renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText('REVERSED RECEIPT')).toBeInTheDocument();
        expect(screen.getByText('CANCELLED')).toBeInTheDocument();
        expect(screen.getByText('REV-2026-00015')).toBeInTheDocument();
        expect(screen.getByText(/Reason: Cheque bounced/i)).toBeInTheDocument();
      });
    });

    it('includes print stylesheet that hides app shell and eliminates modal constraints', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockReceipt }
      });

      const { container } = renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      // Verify receipt container has no overflow:hidden or fixed height
      const receiptEl = container.querySelector('#printable-receipt');
      expect(receiptEl).toBeInTheDocument();
      expect(receiptEl.className).not.toContain('overflow-hidden');
      expect(receiptEl.className).not.toContain('h-');

      // Verify Modal classes ensure printable flow (no fixed height, no overflow clipping in print)
      const modalBackdrop = container.querySelector('[aria-hidden="true"]');
      expect(modalBackdrop).toHaveClass('print:hidden');

      const modalHeader = container.querySelector('#modal-title')?.closest('div.border-b');
      expect(modalHeader).toHaveClass('print:hidden');

      const modalFooter = screen.getByRole('button', { name: /Print Receipt/i }).closest('div.border-t');
      expect(modalFooter).toHaveClass('print:hidden');

      const modalDialog = container.querySelector('[role="dialog"]');
      expect(modalDialog).toHaveClass('print:static');
      expect(modalDialog).toHaveClass('print:block');

      // Inspect injected print stylesheet rules
      const styleTag = container.querySelector('style');
      expect(styleTag).toBeInTheDocument();
      const css = styleTag.textContent;

      // 1. Sensible page size and 12mm margins
      expect(css).toContain('size: A4 portrait');
      expect(css).toContain('margin: 12mm');

      // 2. Hides app shell, navigation, buttons, and chrome
      expect(css).toContain('aside, header, nav, footer, button, .no-print');
      expect(css).toContain('display: none !important');

      // 3. Resets ancestors: overflow: visible, position: static, height: auto
      expect(css).toContain('overflow: visible !important');
      expect(css).toContain('position: static !important');
      expect(css).toContain('max-height: none !important');

      // 4. Receipt avoids page breaks, keeps exact colors, removes rounded outer card, and hides non-receipt page content
      expect(css).toContain('break-inside: avoid !important');
      expect(css).toContain('page-break-inside: avoid !important');
      expect(css).toContain('body:has(#printable-receipt)');
      expect(css).toContain('print-color-adjust: exact !important');
      expect(css).toContain('border-radius: 0 !important');
    });

    it('allows users with payments:reverse to reverse payment from receipt view', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockReceipt }
      });

      renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />,
        {
          role: 'Super Admin',
          permissions: ['*']
        }
      );

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      const reverseBtn = screen.getByRole('button', { name: /Reverse Payment/i });
      expect(reverseBtn).toBeInTheDocument();
      fireEvent.click(reverseBtn);

      // Opens confirmation modal with warning and required reason
      expect(screen.getByText('Reverse Member Payment')).toBeInTheDocument();
      expect(screen.getByText(/Warning: This financial reversal cannot be undone/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Confirm Reversal/i })).toBeDisabled();
    });

    it('hides Reverse Payment button in receipt view for Club Admin (read-only)', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockReceipt }
      });

      renderWithProviders(
        <ReceiptViewModal isOpen={true} paymentId="pay1" onClose={vi.fn()} />,
        {
          role: 'Club Admin',
          permissions: ['members:read', 'payments:read']
        }
      );

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });

      expect(screen.queryByRole('button', { name: /Reverse Payment/i })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Print Receipt/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });
  });

  describe('5. Role Permissions Matrix', () => {
    const mockDetail = {
      _id: 'sub1',
      title: 'Annual Regular 2026-27',
      fiscalYear: '2026-27',
      amountPayable: 1000000,
      amountPaid: 600000,
      balance: 400000,
      status: 'Partial',
      payments: [
        {
          _id: 'pay1',
          receiptNumber: 'REC-2026-00001',
          paymentDate: '2026-05-10T10:00:00.000Z',
          amount: 600000,
          paymentMode: 'Cash',
          reversed: false
        }
      ]
    };

    it('Accounts Manager has Record Payment and Reverse actions', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockDetail }
      });

      renderWithProviders(
        <SubscriptionDetailDrawer isOpen={true} subscriptionId="sub1" onClose={vi.fn()} />,
        {
          role: 'Accounts Manager',
          permissions: ['subscriptions:read', 'subscriptions:manage', 'payments:read', 'payments:create', 'payments:reverse']
        }
      );

      await waitFor(() => {
        expect(screen.getByText('Record Payment')).toBeInTheDocument();
      });

      // Reverse action button present for unreversed payment
      expect(screen.getByTitle('Reverse Payment')).toBeInTheDocument();
    });

    it('Club Admin has read/print access but CANNOT record or reverse payments', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: { success: true, data: mockDetail }
      });

      renderWithProviders(
        <SubscriptionDetailDrawer isOpen={true} subscriptionId="sub1" onClose={vi.fn()} />,
        {
          role: 'Club Admin',
          permissions: ['subscriptions:read', 'subscriptions:manage', 'payments:read']
        }
      );

      await waitFor(() => {
        expect(screen.getByText('Annual Regular 2026-27 (2026-27)')).toBeInTheDocument();
      });

      // Record Payment and Reverse buttons must NOT be rendered
      expect(screen.queryByText('Record Payment')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Reverse Payment')).not.toBeInTheDocument();

      // Print receipt button IS available
      expect(screen.getByTitle('Print Receipt')).toBeInTheDocument();
    });

    it('Project Manager and Content Manager are denied access (403)', async () => {
      renderWithProviders(
        <Routes>
          <Route
            path="/admin/subscriptions"
            element={
              <RequirePermission permission="subscriptions:read">
                <div>Protected Subscriptions Content</div>
              </RequirePermission>
            }
          />
          <Route path="/admin/forbidden" element={<ForbiddenPage />} />
        </Routes>,
        {
          role: 'Project Manager',
          permissions: ['projects:read', 'projects:manage', 'project_expense_create'],
          initialEntries: ['/admin/subscriptions']
        }
      );

      // Denied access redirects to forbidden page
      await waitFor(() => {
        expect(screen.getByText('Access Denied (403)')).toBeInTheDocument();
      });
      expect(screen.queryByText('Protected Subscriptions Content')).not.toBeInTheDocument();
    });

    it('Payments List: Super Admin and Accounts Manager see Reverse button; Club Admin sees View only', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockPayments,
          meta: { total: 2, page: 1, limit: 25, totalPages: 1 }
        }
      });

      // 1. Super Admin sees Reverse button
      const { unmount: unmountSuperAdmin } = renderWithProviders(<PaymentsListPage />, {
        role: 'Super Admin',
        permissions: ['*']
      });

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });
      expect(screen.getByTitle('Reverse Payment')).toBeInTheDocument();
      unmountSuperAdmin();

      // 2. Accounts Manager sees Reverse button
      const { unmount: unmountAccounts } = renderWithProviders(<PaymentsListPage />, {
        role: 'Accounts Manager',
        permissions: ['payments:read', 'payments:create', 'payments:reverse']
      });

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });
      expect(screen.getByTitle('Reverse Payment')).toBeInTheDocument();
      unmountAccounts();

      // 3. Club Admin sees View only (no Reverse button)
      renderWithProviders(<PaymentsListPage />, {
        role: 'Club Admin',
        permissions: ['members:read', 'members:manage', 'subscriptions:read', 'payments:read']
      });

      await waitFor(() => {
        expect(screen.getByText('REC-2026-00042')).toBeInTheDocument();
      });
      expect(screen.getAllByTitle('Print Official Receipt').length).toBe(2);
      expect(screen.queryByTitle('Reverse Payment')).not.toBeInTheDocument();
    });

    it('Payments List: Project Manager and Content Manager are denied access to /admin/payments', async () => {
      renderWithProviders(
        <Routes>
          <Route
            path="/admin/payments"
            element={
              <RequirePermission permission="payments:read">
                <div>Protected Payments Content</div>
              </RequirePermission>
            }
          />
          <Route path="/admin/forbidden" element={<ForbiddenPage />} />
        </Routes>,
        {
          role: 'Project Manager',
          permissions: ['projects:read', 'projects:manage'],
          initialEntries: ['/admin/payments']
        }
      );

      await waitFor(() => {
        expect(screen.getByText('Access Denied (403)')).toBeInTheDocument();
      });
      expect(screen.queryByText('Protected Payments Content')).not.toBeInTheDocument();
    });
  });

  describe('6. Member Detail Drawer Integration', () => {
    it('loads and displays member subscriptions in MemberDetailDrawer', async () => {
      const mockMember = {
        _id: 'm1',
        firstName: 'Rajesh',
        lastName: 'Sharma',
        phone: '+91 98765 43210',
        status: 'Active'
      };

      vi.spyOn(api, 'get').mockImplementation((url, config) => {
        if (url === '/subscriptions') {
          return Promise.resolve({
            data: {
              success: true,
              data: [
                {
                  _id: 'sub1',
                  title: 'Annual Regular 2026-27',
                  fiscalYear: '2026-27',
                  amountPayable: 1000000,
                  amountPaid: 600000,
                  balance: 400000,
                  status: 'Partial',
                  dueDate: '2026-06-30'
                }
              ]
            }
          });
        }
        return Promise.reject(new Error(`Unhandled GET ${url}`));
      });

      renderWithProviders(
        <MemberDetailDrawer
          isOpen={true}
          member={mockMember}
          onClose={vi.fn()}
        />
      );

      // Switch to subscriptions tab
      const subscriptionsTab = screen.getByRole('button', { name: 'Subscriptions' });
      fireEvent.click(subscriptionsTab);

      await waitFor(() => {
        expect(screen.getByText('Annual Regular 2026-27')).toBeInTheDocument();
      });

      // Verify amounts and status badge
      expect(screen.getByText('₹ 10,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 6,000')).toBeInTheDocument();
      expect(screen.getByText('₹ 4,000')).toBeInTheDocument();
      expect(screen.getByText('Partial')).toBeInTheDocument();
    });
  });
});
