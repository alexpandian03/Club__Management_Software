import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AttendanceChecklistModal from '../pages/meetings/AttendanceChecklistModal.jsx';
import MemberDetailDrawer from '../pages/members/MemberDetailDrawer.jsx';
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

describe('Attendance Checklist & Member Integration Suite (Task 10D)', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const mockActiveMembers = [
    { _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu', clubRole: 'President', status: 'Active' },
    { _id: 'm-2', firstName: 'Suresh', lastName: 'Raina', clubRole: 'Treasurer', status: 'Active' },
    { _id: 'm-3', firstName: 'Anand', lastName: 'Kumar', clubRole: 'Member', status: 'Active' }
  ];

  const mockMeetingWithDeactivated = {
    _id: 'meet-1',
    title: 'Regular Fellowship Meeting',
    attendance: [
      { memberId: { _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu' }, status: 'Present', notes: 'Arrived early' },
      {
        memberId: { _id: 'm-deact', firstName: 'Kapil', lastName: 'Dev', status: 'Deactivated' },
        status: 'Excused',
        notes: 'Prior leave'
      }
    ]
  };

  const renderModal = (authContextValue = {}) => {
    const defaultAuth = {
      user: { _id: 'u-admin', roleName: 'Club Admin' },
      hasPermission: (perm) => ['meetings:read', 'meetings:manage'].includes(perm),
      ...authContextValue
    };

    return render(
      <AuthContext.Provider value={defaultAuth}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AttendanceChecklistModal
              isOpen={true}
              onClose={vi.fn()}
              meetingId="meet-1"
              meetingTitle="Regular Fellowship Meeting"
              onSuccess={vi.fn()}
            />
          </ToastProvider>
        </QueryClientProvider>
      </AuthContext.Provider>
    );
  };

  describe('1. Attendance Checklist Features', () => {
    it('renders members roster with pre-filled status and keeps deactivated member read-only', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/meetings/meet-1')) {
          return Promise.resolve({ data: { success: true, data: mockMeetingWithDeactivated } });
        }
        if (url.includes('/members')) {
          return Promise.resolve({ data: { success: true, data: mockActiveMembers } });
        }
        return Promise.reject(new Error('Unknown url'));
      });

      renderModal();

      await waitFor(() => {
        expect(screen.getByText('Ramesh Babu')).toBeInTheDocument();
      });

      expect(screen.getByText('Suresh Raina')).toBeInTheDocument();
      expect(screen.getByText('Anand Kumar')).toBeInTheDocument();

      // Deactivated member with past attendance is displayed with badge and disabled buttons
      expect(screen.getByText('Kapil Dev')).toBeInTheDocument();
      expect(screen.getByText(/Deactivated \(Read-Only\)/i)).toBeInTheDocument();
    });

    it('shows live counts summary (Total, Present, Excused, Absent, Unmarked)', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/meetings/meet-1')) {
          return Promise.resolve({ data: { success: true, data: mockMeetingWithDeactivated } });
        }
        if (url.includes('/members')) {
          return Promise.resolve({ data: { success: true, data: mockActiveMembers } });
        }
        return Promise.reject(new Error('Unknown url'));
      });

      renderModal();

      await waitFor(() => {
        expect(screen.getByText(/Total: 4/)).toBeInTheDocument();
      });

      expect(screen.getByText(/Present: 1/)).toBeInTheDocument();
      expect(screen.getByText(/Excused: 1/)).toBeInTheDocument();
      expect(screen.getByText(/Unmarked: 2/)).toBeInTheDocument();
    });

    it('Mark All Present button marks all active members present and updates count', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/meetings/meet-1')) {
          return Promise.resolve({ data: { success: true, data: { _id: 'meet-1', attendance: [] } } });
        }
        if (url.includes('/members')) {
          return Promise.resolve({ data: { success: true, data: mockActiveMembers } });
        }
        return Promise.reject(new Error('Unknown url'));
      });

      renderModal();

      await waitFor(() => {
        expect(screen.getByText('Ramesh Babu')).toBeInTheDocument();
      });

      const markAllBtn = screen.getByRole('button', { name: /Mark All Present/i });
      fireEvent.click(markAllBtn);

      await waitFor(() => {
        expect(screen.getByText(/Present: 3/)).toBeInTheDocument();
      });
      expect(screen.queryByText(/Unmarked:/)).toBeNull();
    });

    it('submits atomic attendance payload to POST /api/v1/meetings/:id/attendance', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/meetings/meet-1')) {
          return Promise.resolve({ data: { success: true, data: { _id: 'meet-1', attendance: [] } } });
        }
        if (url.includes('/members')) {
          return Promise.resolve({ data: { success: true, data: [mockActiveMembers[0]] } });
        }
        return Promise.reject(new Error('Unknown url'));
      });
      api.post.mockResolvedValueOnce({ data: { success: true, data: { attendance: [] } } });

      renderModal();

      await waitFor(() => {
        expect(screen.getByText('Ramesh Babu')).toBeInTheDocument();
      });

      // Click Present for Ramesh Babu
      const presentBtns = screen.getAllByRole('button', { name: /Present/i });
      fireEvent.click(presentBtns[0]);

      // Submit Checklist
      fireEvent.click(screen.getByRole('button', { name: /Save Attendance/i }));

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/meetings/meet-1/attendance',
          {
            attendance: [
              {
                memberId: 'm-1',
                status: 'Present',
                notes: ''
              }
            ]
          }
        );
      });
    });

    it('handles 422 DUPLICATE_ATTENDANCE_MEMBER error from API', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/meetings/meet-1')) {
          return Promise.resolve({ data: { success: true, data: { _id: 'meet-1', attendance: [] } } });
        }
        if (url.includes('/members')) {
          return Promise.resolve({ data: { success: true, data: [mockActiveMembers[0]] } });
        }
        return Promise.reject(new Error('Unknown url'));
      });
      const dupErr = new Error('Duplicate member in checklist');
      dupErr.code = 'DUPLICATE_ATTENDANCE_MEMBER';
      api.post.mockRejectedValueOnce(dupErr);

      renderModal();

      await waitFor(() => {
        expect(screen.getByText('Ramesh Babu')).toBeInTheDocument();
      });

      const presentBtns = screen.getAllByRole('button', { name: /Present/i });
      fireEvent.click(presentBtns[0]);

      fireEvent.click(screen.getByRole('button', { name: /Save Attendance/i }));

      await waitFor(() => {
        expect(screen.getByText(/Duplicate member detected in attendance payload/i)).toBeInTheDocument();
      });
    });
  });

  describe('2. Member Detail Drawer Attendance Integration', () => {
    it('renders "No meetings recorded yet." when member has 0 meetings recorded', async () => {
      api.get.mockImplementation((url) => {
        if (url.includes('/attendance-summary')) {
          return Promise.resolve({
            data: {
              success: true,
              data: {
                memberId: 'm-1',
                firstName: 'Ramesh',
                lastName: 'Babu',
                meetingsCounted: 0,
                present: 0,
                excused: 0,
                absent: 0,
                percentage: 0
              }
            }
          });
        }
        return Promise.resolve({ data: { success: true, data: [] } });
      });

      render(
        <AuthContext.Provider value={{ user: { _id: 'u-1' }, hasPermission: () => true }}>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <MemberDetailDrawer
                isOpen={true}
                member={{ _id: 'm-1', firstName: 'Ramesh', lastName: 'Babu', status: 'Active' }}
                onClose={vi.fn()}
              />
            </ToastProvider>
          </QueryClientProvider>
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Attendance')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Attendance'));

      await waitFor(() => {
        expect(screen.getByText('No meetings recorded yet.')).toBeInTheDocument();
      });
    });
  });
});
