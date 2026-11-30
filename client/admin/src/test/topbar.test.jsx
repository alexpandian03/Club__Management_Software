import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TopBar, getClubInitials } from '../components/layout/TopBar.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  return {
    default: {
      get: vi.fn(),
      post: vi.fn()
    }
  };
});

describe('TopBar Branding & Logo Placeholder (Bug Report 2)', () => {
  let queryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, cacheTime: 0 }
      }
    });
  });

  const renderTopBar = (authValue = {}) => {
    const defaultAuth = {
      user: { _id: 'u-1', email: 'admin@rotary.org', role: 'Super Admin' },
      role: { name: 'Super Admin' },
      logout: vi.fn(),
      ...authValue
    };

    return render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={defaultAuth}>
          <ToastProvider>
            <TopBar onToggleSidebar={vi.fn()} />
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    );
  };

  describe('getClubInitials helper', () => {
    it('extracts two-letter initials from multi-word club names', () => {
      expect(getClubInitials('Rotary Club')).toBe('RC');
      expect(getClubInitials('Rotary Club of Bangalore Heritage')).toBe('RC');
    });

    it('extracts first two characters from single-word club names', () => {
      expect(getClubInitials('Rotary')).toBe('RO');
      expect(getClubInitials('L')).toBe('L');
    });

    it('falls back to default C when empty or invalid', () => {
      expect(getClubInitials('')).toBe('C');
      expect(getClubInitials(null)).toBe('C');
      expect(getClubInitials(undefined)).toBe('C');
    });
  });

  describe('TopBar Component Rendering', () => {
    it('shows placeholder with club initials when logoUrl is empty', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            clubName: 'Rotary Club',
            logoUrl: ''
          }
        }
      });

      renderTopBar();

      await waitFor(() => {
        expect(screen.getByText('Rotary Club')).toBeInTheDocument();
      });

      // Assert placeholder exists with initials
      const placeholder = screen.getByTestId('club-logo-placeholder');
      expect(placeholder).toBeInTheDocument();
      expect(placeholder).toHaveTextContent('RC');
      // No <img> tag should be rendered
      expect(screen.queryByRole('img')).toBeNull();
    });

    it('renders image when logoUrl is provided', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            clubName: 'Rotary Club',
            logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png'
          }
        }
      });

      renderTopBar();

      await waitFor(() => {
        expect(screen.getByText('Rotary Club')).toBeInTheDocument();
      });

      const img = screen.getByRole('img');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'https://res.cloudinary.com/demo/image/upload/logo.png');
      expect(screen.queryByTestId('club-logo-placeholder')).toBeNull();
    });

    it('falls back to placeholder with club initials when image fails to load (onError)', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            clubName: 'Rotary Club',
            logoUrl: 'https://res.cloudinary.com/demo/image/upload/broken-logo.png'
          }
        }
      });

      renderTopBar();

      await waitFor(() => {
        expect(screen.getByText('Rotary Club')).toBeInTheDocument();
      });

      const img = screen.getByRole('img');
      expect(img).toBeInTheDocument();

      // Trigger onError event on the image
      fireEvent.error(img);

      // Now image should be gone, and placeholder should be displayed
      await waitFor(() => {
        expect(screen.queryByRole('img')).toBeNull();
        const placeholder = screen.getByTestId('club-logo-placeholder');
        expect(placeholder).toBeInTheDocument();
        expect(placeholder).toHaveTextContent('RC');
      });
    });
  });

  describe('User Menu Voluntary Change Password', () => {
    it('opens ChangePasswordModal from user menu and validates inputs', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: { clubName: 'Rotary Club', logoUrl: '' }
        }
      });

      renderTopBar();

      // Open user dropdown menu
      const userMenuBtn = screen.getByRole('button', { name: /admin@rotary.org/i });
      fireEvent.click(userMenuBtn);

      // Verify "Change Password" button is present
      const changePwdBtn = screen.getByRole('menuitem', { name: /Change Password/i });
      expect(changePwdBtn).toBeInTheDocument();

      // Click "Change Password"
      fireEvent.click(changePwdBtn);

      // Modal is open
      expect(screen.getByRole('heading', { name: 'Change Password' })).toBeInTheDocument();

      // 1. Submit empty form
      const submitBtn = screen.getByRole('button', { name: 'Change Password' });
      fireEvent.click(submitBtn);

      expect(screen.getByText('Current password is required.')).toBeInTheDocument();
      expect(screen.getByText('New password is required.')).toBeInTheDocument();

      // 2. Short new password
      fireEvent.change(screen.getByLabelText(/Current Password/i), {
        target: { value: 'OldPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/^New Password/i), {
        target: { value: 'short' }
      });
      fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
        target: { value: 'short' }
      });
      fireEvent.click(submitBtn);

      expect(screen.getByText('New password must be at least 8 characters long.')).toBeInTheDocument();

      // 3. Mismatched confirmation
      fireEvent.change(screen.getByLabelText(/^New Password/i), {
        target: { value: 'BrandNewPassword456!' }
      });
      fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
        target: { value: 'DifferentPassword789!' }
      });
      fireEvent.click(submitBtn);

      expect(screen.getByText('New password and confirmation password do not match.')).toBeInTheDocument();

      // 4. Identical current and new password
      fireEvent.change(screen.getByLabelText(/^New Password/i), {
        target: { value: 'OldPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
        target: { value: 'OldPassword123!' }
      });
      fireEvent.click(submitBtn);

      expect(screen.getByText('New password cannot be identical to your current password.')).toBeInTheDocument();
    });

    it('submits valid change password and handles server error and success', async () => {
      api.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: { clubName: 'Rotary Club', logoUrl: '' }
        }
      });
      api.post.mockRejectedValueOnce({
        message: 'Current password is incorrect.'
      });

      const completePasswordChangeMock = vi.fn();
      renderTopBar({ completePasswordChange: completePasswordChangeMock });

      // Open user dropdown and click Change Password
      fireEvent.click(screen.getByRole('button', { name: /admin@rotary.org/i }));
      fireEvent.click(screen.getByRole('menuitem', { name: /Change Password/i }));

      // Fill in form with incorrect current password
      fireEvent.change(screen.getByLabelText(/Current Password/i), {
        target: { value: 'WrongOldPassword123!' }
      });
      fireEvent.change(screen.getByLabelText(/^New Password/i), {
        target: { value: 'ValidNewPassword456!' }
      });
      fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
        target: { value: 'ValidNewPassword456!' }
      });

      const submitBtn = screen.getByRole('button', { name: 'Change Password' });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText('Current password is incorrect.')).toBeInTheDocument();
      });

      // Now mock success
      api.post.mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Password changed successfully. All other active sessions revoked.',
          data: { accessToken: 'new-token' }
        }
      });

      fireEvent.change(screen.getByLabelText(/Current Password/i), {
        target: { value: 'CorrectOldPassword123!' }
      });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(api.post).toHaveBeenCalledWith('/auth/change-password', {
          currentPassword: 'CorrectOldPassword123!',
          newPassword: 'ValidNewPassword456!'
        });
        expect(completePasswordChangeMock).toHaveBeenCalled();
        expect(screen.queryByRole('heading', { name: 'Change Password' })).toBeNull();
      });
    });
  });
});
