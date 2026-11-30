import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MembersPage from '../pages/MembersPage.jsx';
import apiClient from '../services/api.js';

vi.mock('../services/api.js', () => ({
  default: {
    get: vi.fn()
  },
  apiClient: {
    get: vi.fn()
  }
}));

const renderWithQuery = (ui) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
};

describe('Public Members Directory Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders member cards with name, role, classification and photo or initials', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/public/settings') {
        return Promise.resolve({ data: { clubName: 'Test Club' } });
      }
      if (url === '/public/members') {
        return Promise.resolve({
          success: true,
          data: [
            {
              _id: 'internal-id-1',
              title: 'Dr.',
              firstName: 'Deepak',
              lastName: 'Sharma',
              clubRole: 'Past President',
              businessName: 'Sharma Health Diagnostics',
              businessClassification: 'Healthcare',
              profilePhotoUrl: 'https://res.cloudinary.com/club_cloud/image/upload/deepak.jpg'
            },
            {
              _id: 'internal-id-2',
              title: '',
              firstName: 'Ananya',
              lastName: 'Deshmukh',
              clubRole: 'Secretary',
              businessName: 'Deshmukh Legal Associates',
              businessClassification: 'Corporate Law',
              profilePhotoUrl: ''
            }
          ],
          pagination: { total: 2, page: 1, limit: 18, totalPages: 1 }
        });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithQuery(<MembersPage />);

    expect(await screen.findByText('Dr. Deepak Sharma')).toBeInTheDocument();
    expect(screen.getByText('Past President')).toBeInTheDocument();
    expect(screen.getByText('Sharma Health Diagnostics')).toBeInTheDocument();
    expect(screen.getByText('Healthcare')).toBeInTheDocument();

    expect(screen.getByText('Ananya Deshmukh')).toBeInTheDocument();
    expect(screen.getByText('Secretary')).toBeInTheDocument();
    expect(screen.getByText('Deshmukh Legal Associates')).toBeInTheDocument();
    // Initials fallback for member without photo
    expect(screen.getByText('AD')).toBeInTheDocument();
  });

  it('SECURITY INVARIANT: Members cards NEVER render phone, email, date of birth or address even if mocked API contains them', async () => {
    // Maliciously / accidentally leak sensitive fields in mocked response
    apiClient.get.mockImplementation((url) => {
      if (url === '/public/settings') {
        return Promise.resolve({ data: { clubName: 'Test Club' } });
      }
      if (url === '/public/members') {
        return Promise.resolve({
          success: true,
          data: [
            {
              _id: 'internal-mongo-id-99',
              firstName: 'Suresh',
              lastName: 'Joshi',
              clubRole: 'Treasurer',
              businessName: 'Joshi & Co Chartered Accountants',
              businessClassification: 'Auditing',
              phone: '+91 99887 76655',
              email: 'suresh.private@gmail.com',
              dateOfBirth: '1975-08-15',
              address: '42 Secret Lane, Pune',
              internalNotes: 'VIP Donor'
            }
          ],
          pagination: { total: 1, page: 1, limit: 18, totalPages: 1 }
        });
      }
      return Promise.resolve({ data: [] });
    });

    const { container } = renderWithQuery(<MembersPage />);

    expect(await screen.findByText('Suresh Joshi')).toBeInTheDocument();

    // Assert that sensitive fields are completely absent from DOM
    expect(container.innerHTML).not.toContain('+91 99887 76655');
    expect(container.innerHTML).not.toContain('suresh.private@gmail.com');
    expect(container.innerHTML).not.toContain('1975-08-15');
    expect(container.innerHTML).not.toContain('42 Secret Lane');
    expect(container.innerHTML).not.toContain('VIP Donor');

    // Assert that database ID is NOT used as a hyperlink
    const links = container.querySelectorAll('a');
    Array.from(links).forEach((a) => {
      expect(a.getAttribute('href')).not.toContain('internal-mongo-id-99');
    });
  });

  it('sends correct debounced search query and pagination parameters to the API', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/public/settings') {
        return Promise.resolve({ data: { clubName: 'Test Club' } });
      }
      return Promise.resolve({
        success: true,
        data: [],
        pagination: { total: 40, page: 1, limit: 18, totalPages: 3 }
      });
    });

    renderWithQuery(<MembersPage />);

    const searchInput = screen.getByPlaceholderText(/Search by name, role, or business/i);
    fireEvent.change(searchInput, { target: { value: 'Patel' } });

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/public/members', {
        params: { page: 1, limit: 18, search: 'Patel' }
      });
    });
  });

  it('orders leadership roles first (President -> Vice President -> Treasurer -> Secretary -> Member) with unique card styling', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/public/settings') {
        return Promise.resolve({ data: { clubName: 'Test Club' } });
      }
      if (url === '/public/members') {
        return Promise.resolve({
          success: true,
          data: [
            { firstName: 'Regular', lastName: 'One', clubRole: 'Member' },
            { firstName: 'Sec', lastName: 'User', clubRole: 'Secretary' },
            { firstName: 'Treas', lastName: 'User', clubRole: 'Treasurer' },
            { firstName: 'VP', lastName: 'User', clubRole: 'Vice President' },
            { firstName: 'Pres', lastName: 'User', clubRole: 'President' }
          ],
          pagination: { total: 5, page: 1, limit: 18, totalPages: 1 }
        });
      }
      return Promise.resolve({ data: [] });
    });

    const { container } = renderWithQuery(<MembersPage />);
    expect(await screen.findByText('Pres User')).toBeInTheDocument();

    const cards = Array.from(container.querySelectorAll('[data-role]'));
    expect(cards.map((c) => c.getAttribute('data-role'))).toEqual([
      'President',
      'Vice President',
      'Treasurer',
      'Secretary',
      'Member'
    ]);

    expect(cards[0].className).toContain('border-amber-400');
    expect(cards[1].className).toContain('border-navy-700');
    expect(cards[2].className).toContain('border-emerald-600');
    expect(cards[3].className).toContain('border-indigo-500');
    expect(cards[4].className).toContain('border-slate-200');
  });
});
