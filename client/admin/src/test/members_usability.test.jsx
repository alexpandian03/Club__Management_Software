import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import Pagination from '../components/common/Pagination.jsx';
import MembersListPage from '../pages/members/MembersListPage.jsx';
import DeactivateModal from '../pages/members/DeactivateModal.jsx';
import api from '../services/api.js';

const renderWithProviders = (
  ui,
  {
    permissions = ['members:read', 'members:manage', 'members:export'],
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

const mockMembers = [
  {
    _id: 'm1',
    title: 'Dr.',
    firstName: 'Rajesh',
    lastName: 'Sharma',
    phone: '+91 98765 43210',
    email: 'rajesh@example.org',
    membershipType: 'Regular',
    status: 'Active',
    isApprovedForWebsite: true
  },
  {
    _id: 'm2',
    firstName: 'Anita',
    lastName: 'Deshmukh',
    phone: '+91 98450 11111',
    email: 'anita@example.org',
    membershipType: 'Charter',
    status: 'Deactivated',
    isApprovedForWebsite: true // Even though true, must show as Hidden!
  }
];

describe('Members Usability & Shared Pagination Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Shared Pagination Behavior', () => {
    it('hides Previous, Next and "Page X of Y" controls when there is only one page, showing small grey count text', () => {
      render(
        <Pagination
          page={1}
          limit={20}
          total={5}
          itemLabel="members"
          onPageChange={() => {}}
        />
      );

      // Controls must not appear
      expect(screen.queryByRole('button', { name: /Previous page/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Next page/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/Page 1 of/i)).not.toBeInTheDocument();

      // Small grey text count is displayed
      expect(screen.getByText('5 members')).toBeInTheDocument();
    });

    it('renders controls with Previous, Next, and Page indicators when there are multiple pages', () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          page={1}
          limit={20}
          total={45}
          itemLabel="members"
          onPageChange={handlePageChange}
        />
      );

      const prevBtn = screen.getByRole('button', { name: /Previous page/i });
      const nextBtn = screen.getByRole('button', { name: /Next page/i });

      expect(prevBtn).toBeInTheDocument();
      expect(nextBtn).toBeInTheDocument();
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
      expect(screen.getByText(/Showing/i)).toBeInTheDocument();

      // Previous disabled on page 1
      expect(prevBtn).toBeDisabled();
      expect(nextBtn).not.toBeDisabled();

      // No label wrapping: whitespace-nowrap classes applied
      expect(prevBtn).toHaveClass('whitespace-nowrap');
      expect(nextBtn).toHaveClass('whitespace-nowrap');

      fireEvent.click(nextBtn);
      expect(handlePageChange).toHaveBeenCalledWith(2);
    });
  });

  describe('2. Active Counts in Subtitle', () => {
    it('displays the real number of active members in the subtitle even when viewing filtered data', async () => {
      vi.spyOn(api, 'get').mockImplementation((url, config) => {
        if (url === '/members' && config?.params?.status === 'Active' && config?.params?.limit === 1) {
          return Promise.resolve({
            data: {
              success: true,
              data: [mockMembers[0]],
              meta: { total: 42, page: 1, limit: 1, totalPages: 42 }
            }
          });
        }
        return Promise.resolve({
          data: {
            success: true,
            data: mockMembers,
            meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
          }
        });
      });

      renderWithProviders(<MembersListPage />);

      // The subtitle should display the active count (42) rather than the list size (2)
      expect(await screen.findByText(/42 active members/i)).toBeInTheDocument();
    });
  });

  describe('3. Deactivate Dialog with Reason Presets and Other Note Rule', () => {
    it('shows the required explanation and preset selector', () => {
      renderWithProviders(
        <DeactivateModal
          isOpen={true}
          member={mockMembers[0]}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      // Check required explanatory notice
      expect(
        screen.getByText(
          /The member is hidden from the website and from new assignments\. Payment, attendance and project history are kept\. You can restore the member later\./i
        )
      ).toBeInTheDocument();

      // Check presets exist
      const presetSelect = screen.getByLabelText(/Reason/i);
      expect(presetSelect).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Resigned' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Relocated' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Membership lapsed' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Deceased' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Other' })).toBeInTheDocument();
    });

    it('enables deactivation with preset alone and saves preset: note format when note is added', async () => {
      const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
        data: { success: true, data: { ...mockMembers[0], status: 'Deactivated' } }
      });

      renderWithProviders(
        <DeactivateModal
          isOpen={true}
          member={mockMembers[0]}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      const presetSelect = screen.getByLabelText(/Reason/i);
      const submitBtn = screen.getByRole('button', { name: /Deactivate member/i });

      // Initially disabled without preset
      expect(submitBtn).toBeDisabled();

      // Select preset "Resigned"
      fireEvent.change(presetSelect, { target: { value: 'Resigned' } });
      expect(submitBtn).not.toBeDisabled();

      // Add optional note
      const noteInput = screen.getByPlaceholderText(/e\.g\. Relocated out of jurisdiction/i);
      fireEvent.change(noteInput, { target: { value: 'Relocated to Goa' } });

      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith(
          '/members/m1/deactivate',
          expect.objectContaining({
            deactivationReason: 'Resigned: Relocated to Goa'
          })
        );
      });
    });

    it('requires a note of at least 5 characters when "Other" is chosen', async () => {
      renderWithProviders(
        <DeactivateModal
          isOpen={true}
          member={mockMembers[0]}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      const presetSelect = screen.getByLabelText(/Reason/i);
      const submitBtn = screen.getByRole('button', { name: /Deactivate member/i });
      const noteInput = screen.getByPlaceholderText(/e\.g\. Relocated out of jurisdiction/i);

      // Select "Other"
      fireEvent.change(presetSelect, { target: { value: 'Other' } });

      // Disabled until note >= 5 chars
      expect(submitBtn).toBeDisabled();

      fireEvent.change(noteInput, { target: { value: 'Tiny' } });
      expect(submitBtn).toBeDisabled();

      fireEvent.change(noteInput, { target: { value: 'Personal career sabbatical' } });
      expect(submitBtn).not.toBeDisabled();
    });
  });

  describe('4. Default Active Filter & Status Tabs', () => {
    it('loads Active members by default and updates when status tabs are clicked', async () => {
      const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />);

      await screen.findByText(/Dr. Rajesh Sharma/i);

      // Verifies default query includes status: 'Active'
      expect(getSpy).toHaveBeenCalledWith(
        '/members',
        expect.objectContaining({
          params: expect.objectContaining({ status: 'Active' })
        })
      );

      // Click Deactivated tab
      const deactivatedTab = screen.getByRole('tab', { name: 'Deactivated' });
      fireEvent.click(deactivatedTab);

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith(
          '/members',
          expect.objectContaining({
            params: expect.objectContaining({ status: 'Deactivated' })
          })
        );
      });

      // Click All tab
      const allTab = screen.getByRole('tab', { name: 'All' });
      fireEvent.click(allTab);

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith(
          '/members',
          expect.objectContaining({
            params: expect.objectContaining({ page: 1, limit: 20 })
          })
        );
      });
    });
  });

  describe('5. Website Badge and Muted Styling for Deactivated Members', () => {
    it('shows Website badge as "Hidden" for deactivated members even if approved for website', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />);

      await screen.findByText(/Dr. Rajesh Sharma/i);

      // Active member shows Public
      expect(screen.getByText('Public')).toBeInTheDocument();

      // Deactivated member shows Hidden (NOT Public)
      expect(screen.getByText('Hidden')).toBeInTheDocument();
    });
  });

  describe('6. Per-Role Actions & Reactivate vs Deactivate', () => {
    it('shows labelled actions (View, Edit, Deactivate/Reactivate) for Club Admin', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, {
        role: 'Club Admin',
        permissions: ['members:read', 'members:manage', 'members:export']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      // Both rows have View
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);

      // Both rows have Edit
      expect(screen.getAllByRole('button', { name: /Edit/i }).length).toBe(2);

      // Active member has Deactivate (not Reactivate)
      expect(screen.getByRole('button', { name: /Deactivate member/i })).toBeInTheDocument();

      // Deactivated member has Reactivate (not Deactivate)
      expect(screen.getByRole('button', { name: /Reactivate member/i })).toBeInTheDocument();
    });

    it('restricts read-only users (Accounts Manager) to View only', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, {
        role: 'Accounts Manager',
        permissions: ['members:read']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      // Only View is present
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);
      expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Deactivate/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Reactivate/i })).not.toBeInTheDocument();
    });
  });
});
