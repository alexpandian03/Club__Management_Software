import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import HomePage from '../pages/HomePage.jsx';
import apiClient from '../services/api.js';

vi.mock('../services/api.js', () => ({
  default: {
    get: vi.fn()
  },
  apiClient: {
    get: vi.fn()
  }
}));

const renderWithProviders = (ui) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {ui}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('HomePage Section Rendering & Empty Suppression Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides all optional sections when API returns empty data arrays (never displays empty placeholders)', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/public/settings') {
        return Promise.resolve({
          data: {
            clubName: 'Rotary Club of Heritage City',
            motto: 'Service Above Self'
          }
        });
      }
      if (url === '/public/projects') {
        return Promise.resolve({ data: [], pagination: { total: 0 } });
      }
      if (url === '/public/meetings') {
        return Promise.resolve({ data: [], pagination: { total: 0 } });
      }
      if (url === '/public/news') {
        return Promise.resolve({ data: [], pagination: { total: 0 } });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomePage />);

    // Hero must always render
    expect(await screen.findByText('Rotary Club of Heritage City')).toBeInTheDocument();
    expect(screen.getByText('Service Above Self')).toBeInTheDocument();

    // The optional sections MUST NOT appear when their data is empty
    expect(screen.queryByText(/Upcoming Projects/i)).toBeNull();
    expect(screen.queryByText(/Recent Completed Projects/i)).toBeNull();
    expect(screen.queryByText(/Latest News & Stories/i)).toBeNull();
    expect(screen.queryByText(/Next Club Meeting/i)).toBeNull();

    // Quick contact CTA remains visible
    expect(screen.getByText(/Interested in Becoming a Member?/i)).toBeInTheDocument();
  });

  it('renders sections when data is returned from endpoints', async () => {
    const futureDate = new Date(Date.now() + 86400000).toISOString();

    apiClient.get.mockImplementation((url, config) => {
      if (url === '/public/settings') {
        return Promise.resolve({
          data: {
            clubName: 'Lions Club of Bengaluru',
            motto: 'We Serve with Compassion'
          }
        });
      }
      if (url === '/public/projects') {
        if (config?.params?.status === 'Upcoming') {
          return Promise.resolve({
            data: [
              {
                _id: 'proj-1',
                title: 'Solar Lanterns for Rural Schools',
                category: 'Community Service',
                status: 'Upcoming',
                startDate: futureDate,
                photos: []
              }
            ],
            pagination: { total: 1 }
          });
        }
        if (config?.params?.status === 'Completed') {
          return Promise.resolve({
            data: [
              {
                _id: 'proj-2',
                title: 'Eye Checkup Camp 2026',
                category: 'Healthcare',
                status: 'Completed',
                startDate: '2026-01-10T00:00:00.000Z',
                beneficiaryCount: 1200,
                manHours: 48,
                photos: []
              }
            ],
            pagination: { total: 1 }
          });
        }
      }
      if (url === '/public/meetings') {
        return Promise.resolve({
          data: [
            {
              _id: 'meet-1',
              title: 'Fellowship Dinner & Induction',
              meetingType: 'Fellowship',
              meetingDate: futureDate,
              startTime: '19:00',
              venue: 'Grand Magrath Hotel'
            }
          ],
          pagination: { total: 1 }
        });
      }
      if (url === '/public/news') {
        return Promise.resolve({
          data: [
            {
              _id: 'news-1',
              slug: 'annual-gala-announcement',
              title: 'Annual Gala 2026 Announced',
              category: 'Events',
              authorName: 'Secretariat',
              publishedAt: '2026-02-01T10:00:00.000Z'
            }
          ],
          pagination: { total: 1 }
        });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Lions Club of Bengaluru')).toBeInTheDocument();
    expect(await screen.findByText('Upcoming Projects')).toBeInTheDocument();
    expect(screen.getByText('Solar Lanterns for Rural Schools')).toBeInTheDocument();

    expect(await screen.findByText('Recent Completed Projects')).toBeInTheDocument();
    expect(screen.getByText('Eye Checkup Camp 2026')).toBeInTheDocument();

    expect(await screen.findByText('Next Club Meeting')).toBeInTheDocument();
    expect(screen.getByText('Fellowship Dinner & Induction')).toBeInTheDocument();

    expect(await screen.findByText('Latest News & Stories')).toBeInTheDocument();
    expect(screen.getByText('Annual Gala 2026 Announced')).toBeInTheDocument();
  });
});
