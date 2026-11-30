import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import MeetingsListPage from '../pages/meetings/MeetingsListPage.jsx';
import MeetingDetailPage from '../pages/meetings/MeetingDetailPage.jsx';
import MeetingFormModal from '../pages/meetings/MeetingFormModal.jsx';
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

describe('Meetings Feature Suite (Task 10D)', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const mockMeetings = [
    {
      _id: 'meet-1',
      title: 'Weekly Fellowship Meeting #15',
      meetingType: 'Regular',
      meetingDate: '2026-11-25T00:00:00.000Z',
      startTime: '19:00',
      endTime: '21:00',
      venue: 'Club House Emerald Hall',
      description: 'Discussion on annual community service gala',
      minutesOfMeeting: '<p>Meeting commenced with invocation and welcome.</p>',
      guests: [{ name: 'John Doe', designation: 'Past Secretary', organization: 'District 3190', invitedBy: 'Arvind' }],
      specialGuests: [{ name: 'Mayor Jane Smith', designation: 'City Mayor', organization: 'City Council', invitedBy: 'President' }],
      sponsors: [{ name: 'Apex Fellowship Sponsor', logoUrl: '', description: 'Dinner host' }],
      attendance: [
        { memberId: 'm-1', status: 'Present', notes: 'On time' },
        { memberId: 'm-2', status: 'Excused', notes: 'Out of town' },
        { memberId: 'm-3', status: 'Absent', notes: '' }
      ],
      attendanceCounts: {
        total: 3,
        present: 1,
        excused: 1,
        absent: 1
      },
      photos: [],
      documents: [],
      isApprovedForWebsite: true
    },
    {
      _id: 'meet-2',
      title: 'Annual General Assembly 2026',
      meetingType: 'AGM',
      meetingDate: '2026-12-10T00:00:00.000Z',
      startTime: '18:00',
      endTime: '20:30',
      venue: 'Grand Ball Room',
      description: 'Board elections and financial presentation',
      minutesOfMeeting: '',
      guests: [],
      specialGuests: [],
      sponsors: [],
      attendance: [],
      attendanceCounts: { total: 0, present: 0, excused: 0, absent: 0 },
      photos: [],
      documents: [],
      isApprovedForWebsite: false
    }
  ];

  const renderWithProviders = (ui, authContextValue = {}) => {
    const defaultAuth = {
      user: { _id: 'u-admin', email: 'admin@club.org', roleName: 'Club Admin' },
      hasPermission: (perm) => {
        if (Array.isArray(perm)) return perm.some((p) => ['meetings:read', 'meetings:manage', 'meetings:delete'].includes(p));
        return ['meetings:read', 'meetings:manage', 'meetings:delete'].includes(perm);
      },
      ...authContextValue
    };

    return render(
      <AuthContext.Provider value={defaultAuth}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <MemoryRouter initialEntries={['/admin/meetings']}>{ui}</MemoryRouter>
          </ToastProvider>
        </QueryClientProvider>
      </AuthContext.Provider>
    );
  };

  describe('1. Meetings List Page', () => {
    it('renders meetings table with title, type, date, time, venue, attendance, and website badge', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockMeetings,
          pagination: { total: 2, page: 1, limit: 15, totalPages: 1 }
        }
      });

      renderWithProviders(<MeetingsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Weekly Fellowship Meeting #15')).toBeInTheDocument();
      });

      expect(screen.getAllByText('Regular').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Club House Emerald Hall')).toBeInTheDocument();
      expect(screen.getByText('19:00 – 21:00')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument(); // Present
      expect(screen.getByText('3 recorded')).toBeInTheDocument();
      expect(screen.getByText('Public')).toBeInTheDocument();

      expect(screen.getByText('Annual General Assembly 2026')).toBeInTheDocument();
      expect(screen.getAllByText('AGM').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Grand Ball Room')).toBeInTheDocument();
      expect(screen.getByText('Not public')).toBeInTheDocument();
    });

    it('filters meetings by meeting type dropdown', async () => {
      api.get.mockResolvedValue({
        data: {
          success: true,
          data: [mockMeetings[1]],
          pagination: { total: 1, page: 1, limit: 15, totalPages: 1 }
        }
      });

      renderWithProviders(<MeetingsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Annual General Assembly 2026')).toBeInTheDocument();
      });

      const typeSelect = screen.getAllByRole('combobox')[0];
      fireEvent.change(typeSelect, { target: { value: 'AGM' } });

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          '/meetings',
          expect.objectContaining({
            params: expect.objectContaining({ meetingType: 'AGM' })
          })
        );
      });
    });
  });

  describe('2. Meeting Form Modal', () => {
    it('submits new meeting with title, meetingType, venue, date, times, and guests', async () => {
      api.post.mockResolvedValueOnce({ data: { success: true, data: mockMeetings[0] } });

      const handleSuccess = vi.fn();
      renderWithProviders(
        <MeetingFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={handleSuccess}
        />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Meeting Title/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/Meeting Title/i), {
        target: { value: 'Board of Directors Meeting #4' }
      });
      fireEvent.change(screen.getByLabelText(/Meeting Type/i), {
        target: { value: 'Board' }
      });
      fireEvent.change(screen.getByLabelText(/Meeting Venue/i), {
        target: { value: 'Board Room' }
      });
      fireEvent.change(screen.getByLabelText(/Start Time/i), {
        target: { value: '18:00' }
      });
      fireEvent.change(screen.getByLabelText(/Adjournment Time/i), {
        target: { value: '20:00' }
      });

      fireEvent.click(screen.getByRole('button', { name: /Create Meeting/i }));

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/meetings',
          expect.objectContaining({
            title: 'Board of Directors Meeting #4',
            meetingType: 'Board',
            venue: 'Board Room',
            startTime: '18:00',
            endTime: '20:00'
          })
        );
      });
    });

    it('rejects submission when end time is earlier than start time', async () => {
      renderWithProviders(
        <MeetingFormModal isOpen={true} onClose={vi.fn()} />
      );

      await waitFor(() => {
        expect(screen.getByLabelText(/Meeting Title/i)).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/Meeting Title/i), { target: { value: 'Test' } });
      fireEvent.change(screen.getByLabelText(/Meeting Venue/i), { target: { value: 'Venue' } });
      fireEvent.change(screen.getByLabelText(/Start Time/i), { target: { value: '19:00' } });
      fireEvent.change(screen.getByLabelText(/Adjournment Time/i), { target: { value: '17:00' } });

      fireEvent.click(screen.getByRole('button', { name: /Create Meeting/i }));

      expect(screen.getByText('End time must be after start time')).toBeInTheDocument();
      expect(api.post).not.toHaveBeenCalled();
    });
  });

  describe('3. Meeting Detail Page', () => {
    it('renders meeting details, minutes of meeting via SafeHtml, and attendance metric rate', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockMeetings[0]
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
              <MemoryRouter initialEntries={['/admin/meetings/meet-1']}>
                <Routes>
                  <Route path="/admin/meetings/:id" element={<MeetingDetailPage />} />
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </QueryClientProvider>
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Weekly Fellowship Meeting #15')).toBeInTheDocument();
      });

      // Minutes of Meeting rendered via SafeHtml
      expect(screen.getByText('Meeting commenced with invocation and welcome.')).toBeInTheDocument();

      // Attendance metrics: 1 present of 3 total = 33%
      expect(screen.getByText('33%')).toBeInTheDocument();
    });
  });
});
