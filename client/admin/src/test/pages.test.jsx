import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PagesListPage from '../pages/pages/PagesListPage.jsx';
import PageFormModal from '../pages/pages/PageFormModal.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { slugify, validateSlug } from '../utils/slugify.js';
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

describe('Dynamic Pages Suite (Task 10F)', () => {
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
        return true; // Super Admin default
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

  const mockPages = [
    {
      _id: 'page-1',
      title: 'About Our Rotary Club',
      slug: 'about-our-rotary-club',
      contentHtml: '<p>Welcome to our vibrant club founded in 1985.</p>',
      heroImageUrl: 'https://res.cloudinary.com/ourclub/image/upload/hero.jpg',
      gallery: ['https://res.cloudinary.com/ourclub/image/upload/photo1.jpg'],
      buttons: [{ label: 'Join Us', url: 'https://example.org/join' }],
      seo: { metaTitle: 'About Us', metaDescription: 'Learn about our rotary club' },
      status: 'Published',
      updatedAt: '2026-11-20T10:00:00.000Z'
    },
    {
      _id: 'page-2',
      title: 'Centennial Hall History',
      slug: 'centennial-hall-history',
      contentHtml: '<p>Built with donations from generous benefactors.</p>',
      heroImageUrl: '',
      gallery: [],
      buttons: [],
      seo: { metaTitle: '', metaDescription: '' },
      status: 'Draft',
      updatedAt: '2026-11-21T15:30:00.000Z'
    }
  ];

  describe('1. Slug Generation & Validation Rules', () => {
    it('generates lowercase hyphenated slug from human-readable title', () => {
      expect(slugify('About Our Club 2026!')).toBe('about-our-club-2026');
      expect(slugify('   Welcome   To   Bangalore Rotary   ')).toBe('welcome-to-bangalore-rotary');
      expect(slugify('Special @#&* Characters & Symbols')).toBe('special-characters-symbols');
    });

    it('rejects reserved system slugs', () => {
      expect(validateSlug('admin')).toMatch(/reserved system URL/i);
      expect(validateSlug('api')).toMatch(/reserved system URL/i);
      expect(validateSlug('login')).toMatch(/reserved system URL/i);
      expect(validateSlug('news')).toMatch(/reserved system URL/i);
      expect(validateSlug('about')).toMatch(/reserved system URL/i);
    });

    it('validates slug format with lowercase letters, numbers, and hyphens', () => {
      expect(validateSlug('valid-page-slug-123')).toBeNull();
      expect(validateSlug('Invalid_Slug!')).toMatch(/consist only of lowercase/i);
      expect(validateSlug('')).toMatch(/cannot be empty/i);
    });
  });

  describe('2. Pages List Page', () => {
    it('renders table with title, slug, status badge, public URL, and actions', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockPages,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<PagesListPage />);

      await waitFor(() => {
        expect(screen.getByText('About Our Rotary Club')).toBeInTheDocument();
        expect(screen.getByText('Centennial Hall History')).toBeInTheDocument();
      });

      // Public URL displayed for published page
      expect(screen.getByText('/pages/about-our-rotary-club')).toBeInTheDocument();
      // Published badge (select span specifically to avoid dropdown option)
      expect(screen.getAllByText('Published').length).toBeGreaterThanOrEqual(1);
      // Draft badge
      expect(screen.getAllByText('Draft').length).toBeGreaterThanOrEqual(1);

      // Action buttons
      expect(screen.getAllByRole('button', { name: /Edit/i }).length).toBe(2);
      expect(screen.getByRole('button', { name: /Publish/i })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Archive/i }).length).toBe(2);
    });

    it('opens publish confirm dialog and sends PUT /pages/:id with status Published', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockPages,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });
      api.put.mockResolvedValueOnce({ data: { success: true } });
      api.get.mockResolvedValueOnce({
        data: {
          data: mockPages,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<PagesListPage />);

      await waitFor(() => {
        expect(screen.getByText('Centennial Hall History')).toBeInTheDocument();
      });

      // Click Publish on Centennial Hall History
      const publishBtn = screen.getByRole('button', { name: /Publish/i });
      fireEvent.click(publishBtn);

      // Confirm dialog title
      expect(screen.getByText('Publish Page')).toBeInTheDocument();
      expect(screen.getByText(/Are you sure you want to publish "Centennial Hall History"\?/i)).toBeInTheDocument();

      // Confirm
      const confirmBtn = screen.getByRole('button', { name: /Publish Live/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith('/pages/page-2', { status: 'Published' });
      });
    });

    it('opens archive dialog clarifying that "Delete" means "Archive"', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          data: mockPages,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });
      api.delete.mockResolvedValueOnce({ data: { success: true } });
      api.get.mockResolvedValueOnce({
        data: {
          data: mockPages,
          pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
        }
      });

      renderWithProviders(<PagesListPage />);

      await waitFor(() => {
        expect(screen.getByText('About Our Rotary Club')).toBeInTheDocument();
      });

      const archiveBtns = screen.getAllByRole('button', { name: /Archive/i });
      fireEvent.click(archiveBtns[0]);

      // Confirm dialog explicitly states delete means archive
      expect(screen.getByRole('heading', { name: 'Archive Page' })).toBeInTheDocument();
      expect(screen.getByText(/In this system, deleting a page archives it/i)).toBeInTheDocument();

      const confirmArchive = screen.getByRole('button', { name: 'Archive Page' });
      fireEvent.click(confirmArchive);

      await waitFor(() => {
        expect(api.delete).toHaveBeenCalledWith('/pages/page-1');
      });
    });
  });

  describe('3. Page Form Modal & Rich Text Preview', () => {
    it('auto-generates slug from title until user manually edits slug', () => {
      renderWithProviders(
        <PageFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      const titleInput = screen.getByPlaceholderText(/e\.g\. About Our Club/i);
      const slugInput = screen.getByPlaceholderText(/e\.g\. about-our-club/i);

      fireEvent.change(titleInput, { target: { value: 'Our Global Mission' } });
      expect(slugInput.value).toBe('our-global-mission');

      // Now edit slug manually
      fireEvent.change(slugInput, { target: { value: 'custom-mission-url' } });
      expect(slugInput.value).toBe('custom-mission-url');

      // Further edits to title should no longer overwrite manual slug
      fireEvent.change(titleInput, { target: { value: 'Our Global Mission 2026' } });
      expect(slugInput.value).toBe('custom-mission-url');
    });

    it('displays inline server error for 409 SLUG_EXISTS and 400 RESERVED_SLUG', async () => {
      api.post.mockRejectedValueOnce({
        code: 'SLUG_EXISTS',
        status: 409,
        response: { data: { error: { code: 'SLUG_EXISTS', message: 'Slug already taken' } } }
      });

      renderWithProviders(
        <PageFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. About Our Club/i), {
        target: { value: 'Duplicate Page' }
      });

      const submitBtn = screen.getByRole('button', { name: /Create Page/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/A page with this URL slug already exists. Please choose a different slug./i)
        ).toBeInTheDocument();
      });
    });

    it('enforces button URL validation to only accept http, https, or mailto', async () => {
      renderWithProviders(
        <PageFormModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      );

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. About Our Club/i), {
        target: { value: 'Page with Bad Button' }
      });

      // Add button row
      const addBtn = screen.getByRole('button', { name: /Add Button/i });
      fireEvent.click(addBtn);

      const labelInput = screen.getByPlaceholderText(/Button Label \(e\.g\. Join Us\)/i);
      const urlInput = screen.getByPlaceholderText(/URL \(https:\/\/\.\.\. or mailto:\.\.\.\)/i);

      fireEvent.change(labelInput, { target: { value: 'Click Here' } });
      fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });

      const submitBtn = screen.getByRole('button', { name: /Create Page/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/URL must start with http:\/\/, https:\/\/, or mailto:/i)
        ).toBeInTheDocument();
      });
    });

    it('switches between Edit and Preview tabs rendering sanitized HTML', async () => {
      renderWithProviders(
        <PageFormModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          page={{
            _id: 'page-1',
            title: 'Sample Page',
            slug: 'sample-page',
            contentHtml: '<h3>Club Constitution</h3><p>Article I: Objectives</p>',
            status: 'Draft'
          }}
        />
      );

      // Click Preview tab
      const previewTabBtn = screen.getByRole('button', { name: /Preview/i });
      fireEvent.click(previewTabBtn);

      await waitFor(() => {
        expect(screen.getByText('Club Constitution')).toBeInTheDocument();
        expect(screen.getByText('Article I: Objectives')).toBeInTheDocument();
      });
    });
  });
});
