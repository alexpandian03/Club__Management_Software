import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import ForgotPasswordPage from '../pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from '../pages/ResetPasswordPage.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => {
  const mockApi = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  };
  return { default: mockApi, api: mockApi };
});

const renderWithProviders = (ui, { permissions = ['*'], user = { _id: 'u1', email: 'admin@ourclub.org' } } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const authValue = {
    user,
    login: vi.fn(),
    hasPermission: (p) => permissions.includes('*') || permissions.includes(p),
    hasAnyPermission: (ps) => permissions.includes('*') || ps.some((p) => permissions.includes(p))
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </AuthContext.Provider>
  );
};

describe('Phase 2 Task 14A: Forgot Password & Email Settings UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('LoginPage shows "Forgot password?" link to /admin/forgot-password', () => {
    renderWithProviders(<LoginPage />);
    const link = screen.getByRole('link', { name: /Forgot password\?/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/admin/forgot-password');
  });

  it('ForgotPasswordPage submits email and shows success confirmation for active admin', async () => {
    api.post.mockResolvedValueOnce({
      data: { success: true, message: 'Password reset link sent. It expires in 30 minutes.' }
    });

    renderWithProviders(<ForgotPasswordPage />);

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'officer@ourclub.org' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'officer@ourclub.org' });
      expect(screen.getByText(/Password reset link sent\. It expires in 30 minutes\./i)).toBeInTheDocument();
    });
  });

  it('ForgotPasswordPage shows error alert on 404 unknown email and 500 send failure', async () => {
    const notFoundErr = new Error('No admin account found with this email');
    notFoundErr.status = 404;
    notFoundErr.code = 'EMAIL_NOT_FOUND';
    api.post.mockRejectedValueOnce(notFoundErr);

    renderWithProviders(<ForgotPasswordPage />);

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'unknown@ourclub.org' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('No admin account found with this email');
    });
    expect(screen.queryByText(/Password reset link sent/i)).not.toBeInTheDocument();

    const serverErr = new Error('Could not send email. Please try again.');
    serverErr.status = 500;
    serverErr.code = 'EMAIL_SEND_FAILED';
    api.post.mockRejectedValueOnce(serverErr);

    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Could not send email. Please try again.');
    });
  });

  it('ResetPasswordPage removes token from URL with replaceState (StrictMode-safe), validates strength, and handles invalid/expired error', async () => {
    const replaceSpy = vi.spyOn(window.history, 'replaceState');
    window.history.pushState({}, '', '/admin/reset-password?token=abc1234567890token');

    const invalidErr = new Error('Reset link is invalid or has expired.');
    invalidErr.status = 400;
    invalidErr.code = 'INVALID_RESET_TOKEN';
    api.post.mockImplementation((url) => {
      if (url === '/auth/validate-reset-token') {
        return Promise.resolve({ data: { success: true, data: { valid: true } } });
      }
      return Promise.reject(invalidErr);
    });

    renderWithProviders(
      <React.StrictMode>
        <ResetPasswordPage />
      </React.StrictMode>
    );

    // Token stripped from URL immediately, yet still retained in state across StrictMode double-effect
    await waitFor(() => {
      expect(replaceSpy).toHaveBeenCalledWith({}, '', '/admin/reset-password');
    });
    expect(window.location.search).toBe('');
    expect(screen.queryByText(/Invalid or Expired Reset Link/i)).not.toBeInTheDocument();

    // Enter strong password + confirmation
    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'StrongPass123!' }
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'StrongPass123!' }
    });

    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/reset-password-with-token', {
        token: 'abc1234567890token',
        newPassword: 'StrongPass123!'
      });
      expect(screen.getByText(/Invalid or Expired Reset Link/i)).toBeInTheDocument();
    });

    replaceSpy.mockRestore();
  });
});
