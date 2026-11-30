import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ProjectDetailPage from '../pages/ProjectDetailPage.jsx';
import ProjectsListPage from '../pages/ProjectsListPage.jsx';
import apiClient from '../services/api.js';

vi.mock('../services/api.js', () => ({
  default: {
    get: vi.fn()
  },
  apiClient: {
    get: vi.fn()
  }
}));

const renderWithProviders = (ui, { route = '/' } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        {ui}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Projects Detail & 404 View Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders NotFoundPage view when API returns 404 for project detail (e.g. unapproved or non-existent project)', async () => {
    apiClient.get.mockRejectedValueOnce({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Resource not found.'
    });

    renderWithProviders(
      <Routes>
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
      </Routes>,
      { route: '/projects/non-existent-id' }
    );

    // Assert that the 404 Not Found Page is rendered
    expect(await screen.findByText('Page Not Found')).toBeInTheDocument();
    expect(screen.getByText(/The page or resource you are looking for does not exist/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Return to Homepage/i })).toBeInTheDocument();
  });

  it('sends correct status filter and pagination parameters to /public/projects', async () => {
    apiClient.get.mockResolvedValue({
      success: true,
      data: [],
      pagination: { total: 24, page: 1, limit: 12, totalPages: 2 }
    });

    renderWithProviders(<ProjectsListPage />);

    expect(apiClient.get).toHaveBeenCalledWith('/public/projects', {
      params: { page: 1, limit: 12 }
    });

    // Click 'Completed' tab
    const completedTab = screen.getByRole('button', { name: 'Completed' });
    fireEvent.click(completedTab);

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/public/projects', {
        params: { page: 1, limit: 12, status: 'Completed' }
      });
    });
  });
});
