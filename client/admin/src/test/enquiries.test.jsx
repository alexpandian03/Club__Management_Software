import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import EnquiriesInboxPage from '../pages/enquiries/EnquiriesInboxPage.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  return {
    default: {
      get: vi.fn(),
      patch: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    },
    api: {
      get: vi.fn(),
      patch: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    }
  };
});

describe('Public Enquiries Inbox Suite (Task 10F)', () => {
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
      user: { _id: 'u-admin', email: 'admin@ourclub.org' },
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

  const mockEnquiries = [
    {
      _id: 'enq-1',
      name: 'Sunil Kumar',
      email: 'sunil.kumar@example.com',
      phone: '+919876543210',
      subject: 'Interested in Corporate Membership',
      message: 'Hello, I represent ABC Tech. How can our directors join Rotary? <script>alert("xss")</script>',
      status: 'New',
      createdAt: '2026-11-22T08:00:00.000Z',
      notes: [
        {
          authorId: 'u-admin',
          authorName: 'President Rajesh',
          note: 'Called Sunil on 22 Nov. Sent membership brochure.',
          createdAt: '2026-11-22T10:30:00.000Z'
        }
      ]
    },
    {
      _id: 'enq-2',
      name: 'Priya Sharma',
      email: 'priya.sharma@example.org',
      phone: '+919123456789',
      subject: 'Hall Booking for Classical Dance Recital',
      message: 'We want to rent Centennial Hall on 10 Dec 2026.',
      status: 'In Progress',
      createdAt: '2026-11-21T14:00:00.000Z',
      notes: []
    }
  ];

  describe('1. Inbox List & Tabs', () => {
    it('renders inbox with status tabs, unread indicator for New, sender details, and notes count', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      // Verify status tabs
      expect(screen.getByRole('button', { name: 'All' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'In Progress' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Resolved' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Archived' })).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
        expect(screen.getByText('Priya Sharma')).toBeInTheDocument();
      });

      // Unread pulse indicator present for New enquiry
      expect(screen.getByTitle('Unread New Enquiry')).toBeInTheDocument();

      // Notes counter shows 1 for enq-1
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    it('filters by status tab clicking "In Progress"', async () => {
      api.get.mockResolvedValue({
        data: {
          data: [mockEnquiries[1]],
          pagination: { page: 1, limit: 15, total: 1, totalPages: 1 }
        }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      const inProgressTab = screen.getByRole('button', { name: 'In Progress' });
      fireEvent.click(inProgressTab);

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          '/enquiries',
          expect.objectContaining({
            params: expect.objectContaining({ status: 'In Progress' })
          })
        );
      });
    });
  });

  describe('2. Visitor Content Plain-Text Security & Link Behavior', () => {
    it('renders visitor message and name strictly as plain text, preventing HTML execution', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });
      // Single detail fetch
      api.get.mockResolvedValueOnce({
        data: { data: mockEnquiries[0] }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
      });

      // Click "View" on Sunil Kumar
      const viewBtns = screen.getAllByRole('button', { name: /View/i });
      fireEvent.click(viewBtns[0]);

      // Message with script tag must appear as literal plain text string in DOM
      await waitFor(() => {
        expect(
          screen.getByText(/How can our directors join Rotary\? <script>alert\("xss"\)<\/script>/i)
        ).toBeInTheDocument();
      });

      // Assert script element does not exist
      expect(document.querySelector('script[src*="xss"]')).toBeNull();
    });

    it('renders email as mailto: link and phone as tel: link', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });
      api.get.mockResolvedValueOnce({
        data: { data: mockEnquiries[0] }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
      });

      const viewBtns = screen.getAllByRole('button', { name: /View/i });
      fireEvent.click(viewBtns[0]);

      await waitFor(() => {
        const emailLink = screen.getByRole('link', { name: /sunil\.kumar@example\.com/i });
        expect(emailLink).toHaveAttribute('href', 'mailto:sunil.kumar@example.com');

        const phoneLink = screen.getByRole('link', { name: /\+919876543210/i });
        expect(phoneLink).toHaveAttribute('href', 'tel:+919876543210');
      });
    });
  });

  describe('3. Append-Only Internal Notes & Role Guarding', () => {
    it('shows internal notes with author name and timestamp, with ZERO edit or delete controls', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });
      api.get.mockResolvedValueOnce({
        data: { data: mockEnquiries[0] }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
      });

      const viewBtns = screen.getAllByRole('button', { name: /View/i });
      fireEvent.click(viewBtns[0]);

      await waitFor(() => {
        expect(screen.getByText('President Rajesh')).toBeInTheDocument();
        expect(screen.getByText('Called Sunil on 22 Nov. Sent membership brochure.')).toBeInTheDocument();
      });

      // Invariant: zero edit or delete buttons inside notes thread
      expect(screen.queryByRole('button', { name: /Edit Note/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Delete Note/i })).toBeNull();
    });

    it('allows manager to change status and append note via PATCH /enquiries/:id/status', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });
      api.get.mockResolvedValueOnce({
        data: { data: mockEnquiries[0] }
      });
      api.patch.mockResolvedValueOnce({
        data: {
          data: {
            ...mockEnquiries[0],
            status: 'In Progress'
          }
        }
      });
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<EnquiriesInboxPage />);

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
      });

      const viewBtns = screen.getAllByRole('button', { name: /View/i });
      fireEvent.click(viewBtns[0]);

      await waitFor(() => {
        expect(screen.getByDisplayValue('New')).toBeInTheDocument();
      });

      // Change status dropdown to "In Progress"
      const statusSelect = screen.getByDisplayValue('New');
      fireEvent.change(statusSelect, { target: { value: 'In Progress' } });

      await waitFor(() => {
        expect(api.patch).toHaveBeenCalledWith('/enquiries/enq-1/status', {
          status: 'In Progress'
        });
      });
    });

    it('restricts Content Manager (enquiries:read only) to read-only view with NO status or note controls', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockEnquiries,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 }
        }
      });
      api.get.mockResolvedValueOnce({
        data: { data: mockEnquiries[0] }
      });

      // Content Manager auth: has enquiries:read but NOT enquiries:manage
      const contentManagerAuth = {
        user: { _id: 'u-cm', email: 'content@ourclub.org' },
        hasPermission: (perm) => perm === 'enquiries:read'
      };

      renderWithProviders(<EnquiriesInboxPage />, contentManagerAuth);

      await waitFor(() => {
        expect(screen.getByText('Sunil Kumar')).toBeInTheDocument();
      });

      const viewBtns = screen.getAllByRole('button', { name: /View/i });
      fireEvent.click(viewBtns[0]);

      await waitFor(() => {
        expect(screen.getByText('Status is managed by Club Admin.')).toBeInTheDocument();
      });

      // Status dropdown and Append Note form are absent
      expect(screen.queryByRole('combobox')).toBeNull();
      expect(screen.queryByPlaceholderText(/Add an internal note/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /Append Note/i })).toBeNull();
    });
  });
});
