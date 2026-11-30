import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProjectsListPage from '../pages/projects/ProjectsListPage.jsx';
import ProjectDetailPage from '../pages/projects/ProjectDetailPage.jsx';
import ProjectFormModal from '../pages/projects/ProjectFormModal.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  return {
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    },
    api: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    }
  };
});

describe('Projects Feature Suite (Task 10D)', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const mockProjects = [
    {
      _id: 'proj-1',
      title: 'Rural Drinking Water Initiative',
      category: 'Community Health',
      chairmanId: { _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu' },
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '2026-12-15T00:00:00.000Z',
      startTime: '10:00',
      endTime: '16:00',
      venue: 'Kolar Rural District',
      status: 'Upcoming',
      beneficiaryCount: 1200,
      manHours: 180.5,
      budgetedIncome: 5000000,
      budgetedExpense: 3500000,
      actualIncome: 4500000,
      actualExpense: 2000000,
      isApprovedForWebsite: true,
      canEdit: true,
      canDelete: true,
      description: '<p>Drinking water project description</p>',
      sponsors: [{ name: 'Rotary Global Grant', logoUrl: '', description: 'Grant sponsor' }]
    },
    {
      _id: 'proj-2',
      title: 'Tree Plantation Drive',
      category: 'Environment',
      chairmanId: { _id: 'm-2', firstName: 'Suresh', lastName: 'Raina' },
      startDate: '2026-11-10T00:00:00.000Z',
      endDate: '2026-11-10T00:00:00.000Z',
      startTime: '08:00',
      endTime: '12:00',
      venue: 'City Green Park',
      status: 'Completed',
      beneficiaryCount: 3000,
      manHours: 50,
      budgetedIncome: 1000000,
      budgetedExpense: 800000,
      actualIncome: 1000000,
      actualExpense: 750000,
      isApprovedForWebsite: false,
      canEdit: false,
      canDelete: false,
      description: '<p>Tree plantation initiative</p>',
      sponsors: []
    }
  ];

  const renderWithProviders = (ui, authContextValue = {}) => {
    const defaultAuth = {
      user: { _id: 'u-admin', email: 'admin@club.org', roleName: 'Club Admin' },
      hasPermission: (perm) => {
        if (Array.isArray(perm)) return perm.some((p) => ['projects:read', 'projects:create', 'projects:update', 'projects:delete', 'accounts:read'].includes(p));
        return ['projects:read', 'projects:create', 'projects:update', 'projects:delete', 'accounts:read'].includes(perm);
      },
      ...authContextValue
    };

    return render(
      <AuthContext.Provider value={defaultAuth}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <MemoryRouter initialEntries={['/admin/projects']}>{ui}</MemoryRouter>
          </ToastProvider>
        </QueryClientProvider>
      </AuthContext.Provider>
    );
  };

  describe('1. Projects List Page', () => {
    it('renders project list with title, category, chairman, dates, status badge, impact metrics, and website badge', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockProjects,
          pagination: { total: 2, page: 1, limit: 15, totalPages: 1 }
        }
      });

      renderWithProviders(<ProjectsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Rural Drinking Water Initiative')).toBeInTheDocument();
      });

      expect(screen.getByText('Community Health')).toBeInTheDocument();
      expect(screen.getByText('Ramesh Babu')).toBeInTheDocument();
      expect(screen.getAllByText('Upcoming').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('1200 lives')).toBeInTheDocument();
      expect(screen.getByText('180.5 hrs')).toBeInTheDocument();
      expect(screen.getByText('Public')).toBeInTheDocument();

      expect(screen.getByText('Tree Plantation Drive')).toBeInTheDocument();
      expect(screen.getByText('Environment')).toBeInTheDocument();
      expect(screen.getByText('Suresh Raina')).toBeInTheDocument();
      expect(screen.getAllByText('Completed').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Not public')).toBeInTheDocument();
    });

    it('respects server-computed canEdit and canDelete booleans for action buttons', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockProjects,
          pagination: { total: 2, page: 1, limit: 15, totalPages: 1 }
        }
      });

      renderWithProviders(<ProjectsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Rural Drinking Water Initiative')).toBeInTheDocument();
      });

      // proj-1 has canEdit: true, canDelete: true
      const editButtons = screen.getAllByTitle('Edit Project');
      const deleteButtons = screen.getAllByTitle('Delete Project');

      // Only 1 edit button and 1 delete button should be present (for proj-1; proj-2 has canEdit: false, canDelete: false)
      expect(editButtons).toHaveLength(1);
      expect(deleteButtons).toHaveLength(1);
    });

    it('filters projects by status and search input', async () => {
      api.get.mockResolvedValue({
        data: {
          success: true,
          data: [mockProjects[0]],
          pagination: { total: 1, page: 1, limit: 15, totalPages: 1 }
        }
      });

      renderWithProviders(<ProjectsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Rural Drinking Water Initiative')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Search projects by title/i);
      fireEvent.change(searchInput, { target: { value: 'Water' } });

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          '/projects',
          expect.objectContaining({
            params: expect.objectContaining({ search: 'Water' })
          })
        );
      });
    });
  });

  describe('2. Project Form Modal & Website Approval Guard', () => {
    it('allows Club Admin to toggle website approval and parses rupees to integer paise', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: [{ _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu', clubRole: 'President' }]
        }
      });
      api.post.mockResolvedValueOnce({ data: { success: true, data: mockProjects[0] } });

      const handleSuccess = vi.fn();
      renderWithProviders(
        <ProjectFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={handleSuccess}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Project Title/i)).toBeInTheDocument();
      });

      // Fill required fields
      fireEvent.change(screen.getByLabelText(/Project Title/i), {
        target: { value: 'New Literacy Initiative' }
      });
      fireEvent.change(screen.getByLabelText(/Project Chairman/i), {
        target: { value: 'm-1' }
      });
      fireEvent.change(screen.getByLabelText(/Physical Venue/i), {
        target: { value: 'City Hall' }
      });

      // Income in rupees: 50000 -> 5000000 paise
      fireEvent.change(screen.getByLabelText(/Budgeted Income/i), {
        target: { value: '50000' }
      });

      // Website approval toggle is enabled for Club Admin
      const approvalCheckbox = screen.getByLabelText(/Approved for Public Website Display/i);
      expect(approvalCheckbox).not.toBeDisabled();
      fireEvent.click(approvalCheckbox);
      expect(approvalCheckbox).toBeChecked();

      // Submit
      fireEvent.click(screen.getByRole('button', { name: /Create Project/i }));

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/projects',
          expect.objectContaining({
            title: 'New Literacy Initiative',
            chairmanId: 'm-1',
            venue: 'City Hall',
            budgetedIncome: 5000000,
            isApprovedForWebsite: true
          })
        );
      });
    });

    it('disables website approval toggle for Project Manager role with explanation', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: [{ _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu' }]
        }
      });

      const pmAuth = {
        user: { _id: 'u-pm', email: 'pm@club.org', roleName: 'Project Manager' },
        hasPermission: (perm) => ['projects:read', 'projects:create', 'projects:update'].includes(perm)
      };

      renderWithProviders(
        <ProjectFormModal isOpen={true} onClose={vi.fn()} />,
        pmAuth
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Approved for Public Website Display/i)).toBeInTheDocument();
      });

      const approvalCheckbox = screen.getByLabelText(/Approved for Public Website Display/i);
      expect(approvalCheckbox).toBeDisabled();
      expect(
        screen.getByText(/Only Club Admin or Super Admin may approve projects for website display/i)
      ).toBeInTheDocument();
    });

    it('handles 403 PROJECT_LOCKED_APPROVED error from API', async () => {
      api.get.mockResolvedValueOnce({
        data: { success: true, data: [{ _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu' }] }
      });
      const lockedErr = new Error('Approved projects cannot be modified by Project Manager');
      lockedErr.code = 'PROJECT_LOCKED_APPROVED';
      api.put.mockRejectedValueOnce(lockedErr);

      renderWithProviders(
        <ProjectFormModal
          isOpen={true}
          project={mockProjects[0]}
          onClose={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Update Project/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/Project Title/i)).toHaveValue('Rural Drinking Water Initiative');
        expect(screen.getByText(/Ramesh Babu/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Update Project/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/This project is approved for the public website and cannot be modified by Project Managers/i)
        ).toBeInTheDocument();
      });
    });

    it('removes manual status selector and automatically computes status based on dates', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: [{ _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu' }]
        }
      });
      api.post.mockResolvedValueOnce({ data: { success: true, data: mockProjects[0] } });

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const todayStr = `${year}-${month}-${day}`;

      const tomorrow = new Date(now.getTime() + 86400000);
      const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

      const dayAfter = new Date(now.getTime() + 2 * 86400000);
      const dayAfterStr = `${dayAfter.getFullYear()}-${String(dayAfter.getMonth() + 1).padStart(2, '0')}-${String(dayAfter.getDate()).padStart(2, '0')}`;

      const yesterday = new Date(now.getTime() - 86400000);
      const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

      const twoDaysAgo = new Date(now.getTime() - 2 * 86400000);
      const twoDaysAgoStr = `${twoDaysAgo.getFullYear()}-${String(twoDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(twoDaysAgo.getDate()).padStart(2, '0')}`;

      renderWithProviders(
        <ProjectFormModal isOpen={true} onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Project Title/i)).toBeInTheDocument();
      });

      // 1. Choosable <select> for Lifecycle Status does NOT exist
      expect(screen.queryByRole('combobox', { name: /Lifecycle Status/i })).not.toBeInTheDocument();

      // 2. By default startDate is today, so status badge shows "Ongoing"
      expect(screen.getByText('Ongoing')).toBeInTheDocument();
      expect(screen.getByText(/Auto-computed from dates/i)).toBeInTheDocument();

      // 3. Change dates to future -> badge automatically shows "Upcoming"
      fireEvent.change(screen.getByLabelText(/Start Date/i), { target: { value: tomorrowStr } });
      fireEvent.change(screen.getByLabelText(/End Date/i), { target: { value: dayAfterStr } });
      expect(screen.getByText('Upcoming')).toBeInTheDocument();

      // 4. Change dates to past -> badge automatically shows "Completed"
      fireEvent.change(screen.getByLabelText(/Start Date/i), { target: { value: twoDaysAgoStr } });
      fireEvent.change(screen.getByLabelText(/End Date/i), { target: { value: yesterdayStr } });
      expect(screen.getByText('Completed')).toBeInTheDocument();

      // 5. Change start date back to today -> badge shows "Ongoing" and payload contains status: 'Ongoing'
      fireEvent.change(screen.getByLabelText(/Start Date/i), { target: { value: todayStr } });
      fireEvent.change(screen.getByLabelText(/End Date/i), { target: { value: tomorrowStr } });
      expect(screen.getByText('Ongoing')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Project Title/i), { target: { value: 'Today Eye Camp' } });
      fireEvent.change(screen.getByLabelText(/Project Chairman/i), { target: { value: 'm-1' } });
      fireEvent.change(screen.getByLabelText(/Physical Venue/i), { target: { value: 'Trichy' } });

      fireEvent.click(screen.getByRole('button', { name: /Create Project/i }));

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/projects',
          expect.objectContaining({
            title: 'Today Eye Camp',
            startDate: todayStr,
            endDate: tomorrowStr,
            status: 'Ongoing'
          })
        );
      });
    });
  });

  describe('3. Project Detail Page', () => {
    it('renders overview with SafeHtml description and sponsors', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockProjects[0]
        }
      });

      render(
        <AuthContext.Provider
          value={{
            user: { _id: 'u-admin', roleName: 'Club Admin' },
            hasPermission: () => true
          }}
        >
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <MemoryRouter initialEntries={['/admin/projects/proj-1']}>
                <Routes>
                  <Route path="/admin/projects/:id" element={<ProjectDetailPage />} />
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </QueryClientProvider>
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Rural Drinking Water Initiative')).toBeInTheDocument();
      });

      // Narrative rendered safely
      expect(screen.getByText('Drinking water project description')).toBeInTheDocument();
      // Sponsors
      expect(screen.getByText('Rotary Global Grant')).toBeInTheDocument();
      expect(screen.getByText('Grant sponsor')).toBeInTheDocument();
    });

    it('shows Finances tab when user has accounts:read and renders integer paise currency', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockProjects[0]
        }
      });

      render(
        <AuthContext.Provider
          value={{
            user: { _id: 'u-admin', roleName: 'Club Admin' },
            hasPermission: (perm) => perm === 'accounts:read'
          }}
        >
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <MemoryRouter initialEntries={['/admin/projects/proj-1']}>
                <Routes>
                  <Route path="/admin/projects/:id" element={<ProjectDetailPage />} />
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </QueryClientProvider>
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Finances & Accounts')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Finances & Accounts'));

      expect(screen.getByText('Fundraising / Income')).toBeInTheDocument();
      expect(screen.getByText('Expenditure')).toBeInTheDocument();
      // Net surplus: 4500000 - 2000000 = 2500000 paise = Rs 25,000
      expect(screen.getByText(/25,000/)).toBeInTheDocument();
    });
  });
});
