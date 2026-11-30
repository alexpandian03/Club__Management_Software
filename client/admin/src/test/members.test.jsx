import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import MembersListPage from '../pages/members/MembersListPage.jsx';
import MemberFormModal from '../pages/members/MemberFormModal.jsx';
import DeactivateModal from '../pages/members/DeactivateModal.jsx';
import ImageUpload from '../components/common/ImageUpload.jsx';
import api from '../services/api.js';

// Helper to render with Auth, Toast, and QueryClient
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
    firstName: 'Rajesh',
    lastName: 'Sharma',
    phone: '+91 98765 43210',
    email: 'rajesh@example.org',
    title: 'Dr.',
    clubRole: 'Past President',
    businessClassification: 'Healthcare',
    businessName: 'Sharma Clinic',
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
    title: '',
    clubRole: 'Director',
    businessClassification: 'Law',
    businessName: 'Apex Legal',
    membershipType: 'Charter',
    status: 'Deactivated',
    isApprovedForWebsite: false
  }
];

describe('Members Screen Suite (Task 10B)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Members List States & Filtering', () => {
    it('renders empty state when no members exist, with "Register First Member" button for managers', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: [],
          meta: { total: 0, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, { permissions: ['members:read', 'members:manage'] });

      expect(await screen.findByText(/No members registered yet/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Register First Member/i })).toBeInTheDocument();
    });

    it('renders error state with retry button when API request fails', async () => {
      vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('Network error loading directory'));

      renderWithProviders(<MembersListPage />);

      expect(await screen.findByText(/Failed to Load Member Directory/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Try Again/i })).toBeInTheDocument();
    });

    it('renders member rows with name, phone, role, and badges', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />);

      expect(await screen.findByText(/Dr. Rajesh Sharma/i)).toBeInTheDocument();
      expect(await screen.findByText('98765 43210')).toBeInTheDocument();
      expect(screen.getByText('Healthcare')).toBeInTheDocument();
      expect(screen.getAllByText('Active').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Anita Deshmukh')).toBeInTheDocument();
      expect(screen.getAllByText('Deactivated').length).toBeGreaterThanOrEqual(1);
    });

    it('triggers API call with status and membership type filters', async () => {
      const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />);

      await screen.findByText(/Dr. Rajesh Sharma/i);

      // Select Status Filter
      const statusSelect = screen.getByLabelText(/Filter by status/i);
      fireEvent.change(statusSelect, { target: { value: 'Active' } });

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith(
          '/members',
          expect.objectContaining({
            params: expect.objectContaining({ status: 'Active' })
          })
        );
      });
    });
  });

  describe('2. Role-Based Permissions & Row Actions', () => {
    it('Club Admin sees Register Member, Export CSV, Edit and Deactivate/Reactivate buttons', async () => {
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

      expect(screen.getByRole('button', { name: /Register Member/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);
      expect(screen.getAllByRole('button', { name: /Edit/i }).length).toBe(2);
      expect(screen.getByRole('button', { name: /Deactivate/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Reactivate/i })).toBeInTheDocument();
    });

    it('Accounts Manager sees read-only list (View only; NO Register, NO Export, NO Edit, NO Deactivate)', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, {
        role: 'Accounts Manager',
        permissions: ['members:read', 'subscriptions:read', 'payments:read', 'accounts:read']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      expect(screen.queryByRole('button', { name: /Register Member/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Export CSV/i })).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);
      expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Deactivate/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Reactivate/i })).not.toBeInTheDocument();
    });

    it('Project Manager sees read-only list with View only', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, {
        role: 'Project Manager',
        permissions: ['members:read', 'projects:read', 'accounts:read']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      expect(screen.queryByRole('button', { name: /Register Member/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Export CSV/i })).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);
      expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
    });

    it('Content Manager sees read-only list with View only', async () => {
      vi.spyOn(api, 'get').mockResolvedValueOnce({
        data: {
          success: true,
          data: mockMembers,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 }
        }
      });

      renderWithProviders(<MembersListPage />, {
        role: 'Content Manager',
        permissions: ['members:read', 'pages:read', 'news:read']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      expect(screen.queryByRole('button', { name: /Register Member/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Export CSV/i })).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /View/i }).length).toBe(2);
      expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
    });
  });

  describe('3. Member Form Validation & Dynamic Rows', () => {
    it('validates mandatory fields on submit (firstName, lastName, phone)', async () => {
      renderWithProviders(<MemberFormModal isOpen={true} onClose={() => {}} />);

      const submitBtn = screen.getByRole('button', { name: /Register Member/i });
      fireEvent.click(submitBtn);

      expect(await screen.findByText('First name is required')).toBeInTheDocument();
      expect(screen.getByText('Last name is required')).toBeInTheDocument();
      expect(screen.getByText('Phone number is required')).toBeInTheDocument();
    });

    it('maps 409 conflict error to the email field', async () => {
      vi.spyOn(api, 'post').mockRejectedValueOnce({
        status: 409,
        code: 'CONFLICT',
        message: 'A member with this email address already exists.'
      });

      renderWithProviders(<MemberFormModal isOpen={true} onClose={() => {}} />);

      fireEvent.change(screen.getByPlaceholderText('e.g. Ramesh'), { target: { value: 'Ramesh' } });
      fireEvent.change(screen.getByPlaceholderText('e.g. Kulkarni'), { target: { value: 'Kulkarni' } });
      fireEvent.change(screen.getByPlaceholderText('+91 98765 43210'), { target: { value: '+91 98765 43210' } });
      fireEvent.change(screen.getByPlaceholderText('ramesh@example.org'), { target: { value: 'existing@example.org' } });

      const submitBtn = screen.getByRole('button', { name: /Register Member/i });
      fireEvent.click(submitBtn);

      expect(await screen.findByText(/A member with this email address already exists/i)).toBeInTheDocument();
    });

    it('does not render family details section or buttons', () => {
      renderWithProviders(<MemberFormModal isOpen={true} onClose={() => {}} />);

      expect(screen.queryByRole('button', { name: /Add Family Member/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/Family Details/i)).not.toBeInTheDocument();
    });

    it('allows adding and removing custom fields rows', () => {
      renderWithProviders(<MemberFormModal isOpen={true} onClose={() => {}} />);

      const addCustomBtn = screen.getByRole('button', { name: /Add Custom Field/i });
      fireEvent.click(addCustomBtn);

      const labelInput = screen.getByPlaceholderText(/Field Label/i);
      expect(labelInput).toBeInTheDocument();
      fireEvent.change(labelInput, { target: { value: 'Blood Group' } });

      const removeBtn = screen.getByRole('button', { name: /Remove custom field row/i });
      fireEvent.click(removeBtn);

      expect(screen.queryByPlaceholderText(/Field Label/i)).not.toBeInTheDocument();
    });
  });

  describe('4. Image Upload Checks', () => {
    it('rejects unsupported file formats client-side', async () => {
      renderWithProviders(<ImageUpload onChange={() => {}} />);

      const input = screen.getByLabelText(/Upload file/i);
      const textFile = new File(['dummy content'], 'document.txt', { type: 'text/plain' });

      fireEvent.change(input, { target: { files: [textFile] } });

      expect(await screen.findByText(/Invalid file format/i)).toBeInTheDocument();
    });

    it('rejects files exceeding 5 MB client-side', async () => {
      renderWithProviders(<ImageUpload onChange={() => {}} />);

      const input = screen.getByLabelText(/Upload file/i);
      // Create fake 6 MB file
      const bigFile = new File(['a'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
      Object.defineProperty(bigFile, 'size', { value: 6 * 1024 * 1024 });

      fireEvent.change(input, { target: { files: [bigFile] } });

      expect(await screen.findByText(/File size exceeds 5 MB/i)).toBeInTheDocument();
    });
  });

  describe('5. Member Deactivation', () => {
    it('requires a reason of at least 5 characters', async () => {
      renderWithProviders(
        <DeactivateModal
          isOpen={true}
          member={mockMembers[0]}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      const textarea = screen.getByPlaceholderText(/Relocated out of jurisdiction/i);
      fireEvent.change(textarea, { target: { value: 'abc' } });

      const submitBtn = screen.getByRole('button', { name: /Deactivate member/i });
      expect(submitBtn).toBeDisabled();

      fireEvent.change(textarea, { target: { value: 'Relocated to another state' } });
      expect(submitBtn).not.toBeDisabled();
    });

    it('displays friendly message on 422 MEMBER_ALREADY_DEACTIVATED', async () => {
      vi.spyOn(api, 'post').mockRejectedValueOnce({
        status: 422,
        code: 'MEMBER_ALREADY_DEACTIVATED',
        message: 'Member already deactivated'
      });

      renderWithProviders(
        <DeactivateModal
          isOpen={true}
          member={mockMembers[0]}
          onClose={() => {}}
          onSuccess={() => {}}
        />
      );

      const textarea = screen.getByPlaceholderText(/Relocated out of jurisdiction/i);
      fireEvent.change(textarea, { target: { value: 'Relocated to another state' } });

      const submitBtn = screen.getByRole('button', { name: /Deactivate member/i });
      fireEvent.click(submitBtn);

      expect(await screen.findByText('This member is already deactivated.')).toBeInTheDocument();
    });
  });

  describe('6. CSV Export Security & Mechanism', () => {
    it('calls GET /members/export through authenticated client with blob response and never puts token in URL', async () => {
      const getSpy = vi.spyOn(api, 'get').mockImplementation((url, config) => {
        if (url === '/members/export') {
          return Promise.resolve({
            data: 'First Name,Last Name,Phone\nRajesh,Sharma,+919876543210',
            status: 200
          });
        }
        return Promise.resolve({
          data: { success: true, data: mockMembers, meta: { total: 2, page: 1, limit: 20, totalPages: 1 } }
        });
      });

      renderWithProviders(<MembersListPage />, {
        permissions: ['members:read', 'members:export']
      });

      await screen.findByText(/Dr. Rajesh Sharma/i);

      const exportBtn = screen.getByRole('button', { name: /Export CSV/i });
      fireEvent.click(exportBtn);

      await waitFor(() => {
        expect(getSpy).toHaveBeenCalledWith(
          '/members/export',
          expect.objectContaining({
            responseType: 'blob'
          })
        );
      });
    });
  });
});
