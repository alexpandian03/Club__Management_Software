import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';
import EnquiriesInboxPage from '../pages/enquiries/EnquiriesInboxPage.jsx';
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

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  });

const renderWithAuth = (ui, { roleName = 'Super Admin', permissions = ['*'], queryClient } = {}) => {
  const qc = queryClient || createTestQueryClient();
  const authValue = {
    user: { _id: 'u1', email: 'test@club.org', roleName, permissions },
    hasPermission: (perm) => permissions.includes('*') || permissions.includes(perm),
    hasAnyPermission: (perms) =>
      permissions.includes('*') || perms.some((p) => permissions.includes(p)),
    sessionError: null,
    retrySession: vi.fn()
  };

  return {
    queryClient: qc,
    ...render(
      <AuthContext.Provider value={authValue}>
        <QueryClientProvider client={qc}>
          <ToastProvider>
            <MemoryRouter>{ui}</MemoryRouter>
          </ToastProvider>
        </QueryClientProvider>
      </AuthContext.Provider>
    )
  };
};

describe('Sidebar Enquiry Blue Dot Indicator', () => {
  const originalMatchMedia = window.matchMedia;
  const originalTitle = document.title;

  beforeEach(() => {
    vi.clearAllMocks();
    document.title = 'Club Management Admin';
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    document.title = originalTitle;
  });

  it('shows solid blue dot (with no number inside) for allowed roles when New > 0, and sets tab title prefix', async () => {
    api.get.mockResolvedValue({
      data: { success: true, data: { New: 3, 'In Progress': 1, Resolved: 2, Archived: 0, total: 6 } }
    });

    renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Content Manager',
      permissions: ['enquiries:read']
    });

    await waitFor(() => {
      expect(screen.getByTestId('enquiry-new-dot')).toBeInTheDocument();
    });

    const dot = screen.getByTestId('enquiry-new-dot');
    expect(dot.textContent).toBe(''); // No number inside the dot
    expect(dot.querySelector('.bg-blue-600')).toBeTruthy();

    // Accessible visually hidden label and tooltip
    expect(screen.getAllByText('3 new enquiries').length).toBeGreaterThanOrEqual(2);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('3 new enquiries');

    const enquiriesLink = screen.getByRole('link', { name: /Enquiries/i });
    expect(enquiriesLink).toHaveAttribute('title', '3 new enquiries');

    // Browser tab title prefix
    expect(document.title).toBe('(3) Club Management Admin');
  });

  it('hides the blue dot and clears tab title prefix when New count is 0', async () => {
    api.get.mockResolvedValue({
      data: { success: true, data: { New: 0, 'In Progress': 2, Resolved: 1, Archived: 0, total: 3 } }
    });

    renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Club Admin',
      permissions: ['enquiries:read', 'enquiries:manage']
    });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/enquiries/counts');
    });

    expect(screen.queryByTestId('enquiry-new-dot')).not.toBeInTheDocument();
    expect(document.title).toBe('Club Management Admin');
  });

  it('never shows the dot or fetches counts for Accounts Manager and Project Manager', async () => {
    // Accounts Manager
    const { unmount: unmountAcc } = renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Accounts Manager',
      permissions: ['accounts:read', 'accounts:manage', 'payments:read']
    });
    expect(screen.queryByTestId('enquiry-new-dot')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
    unmountAcc();

    // Project Manager
    renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Project Manager',
      permissions: ['projects:read', 'projects:create', 'projects:update']
    });
    expect(screen.queryByTestId('enquiry-new-dot')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('does NOT pulse on initial load or when count stays the same, and starts pulsing ONLY when count increases', async () => {
    let currentCount = 2;
    api.get.mockImplementation(() =>
      Promise.resolve({
        data: { success: true, data: { New: currentCount, total: currentCount } }
      })
    );

    const qc = createTestQueryClient();
    renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Super Admin',
      permissions: ['*'],
      queryClient: qc
    });

    // 1. Initial load: dot appears, NO pulse
    await waitFor(() => {
      expect(screen.getByTestId('enquiry-new-dot')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('enquiry-new-dot-pulse')).not.toBeInTheDocument();

    // 2. Refetch with same count (2 -> 2): still NO pulse
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['enquiries', 'counts'] });
    });
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByTestId('enquiry-new-dot-pulse')).not.toBeInTheDocument();

    // 3. Refetch with increased count (2 -> 3): pulse starts
    currentCount = 3;
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['enquiries', 'counts'] });
    });
    await waitFor(() => {
      expect(screen.getByTestId('enquiry-new-dot-pulse')).toBeInTheDocument();
    });
    expect(screen.getByTestId('enquiry-new-dot-pulse')).toHaveClass('enquiry-dot-pulse');
  });

  it('renders no animation class when prefers-reduced-motion: reduce is active', async () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }));

    let currentCount = 1;
    api.get.mockImplementation(() =>
      Promise.resolve({
        data: { success: true, data: { New: currentCount, total: currentCount } }
      })
    );

    const qc = createTestQueryClient();
    renderWithAuth(<Sidebar isOpen={false} onClose={vi.fn()} />, {
      roleName: 'Super Admin',
      permissions: ['*'],
      queryClient: qc
    });

    await waitFor(() => {
      expect(screen.getByTestId('enquiry-new-dot')).toBeInTheDocument();
    });

    // Increase count (1 -> 2) under reduced motion -> still no pulse animation element
    currentCount = 2;
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['enquiries', 'counts'] });
    });

    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('2 new enquiries');
    });
    expect(screen.queryByTestId('enquiry-new-dot-pulse')).not.toBeInTheDocument();
  });

  it('displays the New count as text on the Enquiries page "New" tab', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/enquiries/counts') {
        return Promise.resolve({
          data: { success: true, data: { New: 3, 'In Progress': 0, Resolved: 0, Archived: 0, total: 3 } }
        });
      }
      return Promise.resolve({
        data: { success: true, data: [], pagination: { page: 1, totalPages: 1, total: 0 } }
      });
    });

    renderWithAuth(
      <>
        <Sidebar isOpen={false} onClose={vi.fn()} />
        <EnquiriesInboxPage />
      </>,
      {
        roleName: 'Club Admin',
        permissions: ['enquiries:read', 'enquiries:manage']
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New (3)' })).toBeInTheDocument();
    });
  });
});
