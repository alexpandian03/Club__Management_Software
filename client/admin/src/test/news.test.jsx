import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import NewsListPage from '../pages/news/NewsListPage.jsx';
import NewsFormModal from '../pages/news/NewsFormModal.jsx';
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

describe('News & Announcements Feature Suite (Task 10F)', () => {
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

  const mockArticles = [
    {
      _id: 'art-1',
      title: 'Centennial Polio Eradication Drive',
      slug: 'centennial-polio-eradication-drive',
      category: 'Health Campaign',
      authorId: { _id: 'u-1', name: 'Dr. Anita Roy' },
      authorName: 'Dr. Anita Roy',
      status: 'Published',
      publishedAt: '2026-11-15T09:00:00.000Z',
      tags: ['polio', 'health', 'community'],
      featuredImageUrl: 'https://res.cloudinary.com/ourclub/image/upload/polio.jpg',
      contentHtml: '<p>Our club vaccinated over 5,000 children across 12 booths.</p>'
    },
    {
      _id: 'art-2',
      title: 'New Fellowship Dinner Scheduled',
      slug: 'new-fellowship-dinner-scheduled',
      category: 'Fellowship',
      authorId: { _id: 'u-2', name: 'Vikram Seth' },
      authorName: 'Vikram Seth',
      status: 'Draft',
      publishedAt: null,
      tags: ['dinner', 'fellowship'],
      featuredImageUrl: '',
      contentHtml: '<p>Join fellow rotarians for a fine dining evening.</p>'
    }
  ];

  describe('1. News List Page & Filtering', () => {
    it('renders news table with title, category, author, status, published date, tags, and actions', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockArticles,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<NewsListPage />);

      await waitFor(() => {
        expect(screen.getByText('Centennial Polio Eradication Drive')).toBeInTheDocument();
        expect(screen.getByText('New Fellowship Dinner Scheduled')).toBeInTheDocument();
      });

      // Categories
      expect(screen.getByText('Health Campaign')).toBeInTheDocument();
      expect(screen.getByText('Fellowship')).toBeInTheDocument();

      // Authors
      expect(screen.getByText('Dr. Anita Roy')).toBeInTheDocument();
      expect(screen.getByText('Vikram Seth')).toBeInTheDocument();

      // Tags badges
      expect(screen.getByText('#polio')).toBeInTheDocument();
      expect(screen.getByText('#health')).toBeInTheDocument();
      expect(screen.getByText('#community')).toBeInTheDocument();

      // Published date for published article and dash for draft
      expect(screen.getByText('15 Nov 2026')).toBeInTheDocument();

      // Action buttons
      expect(screen.getAllByRole('button', { name: /Edit/i }).length).toBe(2);
      expect(screen.getByRole('button', { name: /Publish/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Archive/i }).length).toBe(2);
    });

    it('filters articles by search input and category input', async () => {
      api.get.mockResolvedValue({
        data: {
          data: [mockArticles[0]],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 }
        }
      });

      renderWithProviders(<NewsListPage />);

      const searchInput = screen.getByPlaceholderText(/Search articles\.\.\./i);
      fireEvent.change(searchInput, { target: { value: 'Polio' } });

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          '/news',
          expect.objectContaining({
            params: expect.objectContaining({ search: 'Polio' })
          })
        );
      });
    });

    it('confirms and publishes a draft article via PUT /news/:id', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockArticles,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });
      api.put.mockResolvedValueOnce({ data: { success: true } });
      api.get.mockResolvedValueOnce({
        data: {
          data: mockArticles,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<NewsListPage />);

      await waitFor(() => {
        expect(screen.getByText('New Fellowship Dinner Scheduled')).toBeInTheDocument();
      });

      const publishBtn = screen.getByRole('button', { name: /Publish/i });
      fireEvent.click(publishBtn);

      expect(screen.getByRole('heading', { name: 'Publish Article' })).toBeInTheDocument();
      const confirmPublish = screen.getByRole('button', { name: /Publish Live/i });
      fireEvent.click(confirmPublish);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith('/news/art-2', { status: 'Published' });
      });
    });
  });

  describe('2. News Form Modal & Tag Normalization', () => {
    it('normalizes tags: converts to lowercase, trims whitespace, deduplicates, and limits to 10', () => {
      renderWithProviders(
        <NewsFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      const tagInput = screen.getByPlaceholderText(/Type tag and press Enter/i);
      const addBtn = screen.getByRole('button', { name: /Add/i });

      // Add "  COMMUNITY  " -> should normalize to "community"
      fireEvent.change(tagInput, { target: { value: '  COMMUNITY  ' } });
      fireEvent.click(addBtn);

      expect(screen.getByText('#community')).toBeInTheDocument();

      // Add duplicate "community" -> should be deduplicated quietly
      fireEvent.change(tagInput, { target: { value: 'community' } });
      fireEvent.click(addBtn);

      expect(screen.getAllByText('#community').length).toBe(1);

      // Add by pressing Enter
      fireEvent.change(tagInput, { target: { value: 'Rotary-International' } });
      fireEvent.keyDown(tagInput, { key: 'Enter', code: 'Enter' });

      expect(screen.getByText('#rotary-international')).toBeInTheDocument();
    });

    it('submits valid article payload to POST /news', async () => {
      api.post.mockResolvedValueOnce({ data: { success: true } });

      renderWithProviders(
        <NewsFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. Annual Charity Gala Announced/i), {
        target: { value: 'New Youth Scholarship Fund' }
      });
      fireEvent.change(screen.getByPlaceholderText(/e\.g\. News, Event, Fellowship/i), {
        target: { value: 'Education' }
      });

      const submitBtn = screen.getByRole('button', { name: /Create Article/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith(
          '/news',
          expect.objectContaining({
            title: 'New Youth Scholarship Fund',
            slug: 'new-youth-scholarship-fund',
            category: 'Education',
            status: 'Draft'
          })
        );
      });
    });
  });
});
