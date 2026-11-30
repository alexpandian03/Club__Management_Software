import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EnquiryForm from '../components/enquiry/EnquiryForm.jsx';
import apiClient from '../services/api.js';

vi.mock('../services/api.js', () => ({
  default: {
    post: vi.fn()
  },
  apiClient: {
    post: vi.fn()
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

describe('Public Enquiry Form Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders honeypot input hidden from users and non-focusable', () => {
    renderWithQuery(<EnquiryForm />);

    const honeypot = document.querySelector('input[name="website_hp"]');
    expect(honeypot).toBeInTheDocument();
    expect(honeypot).toHaveAttribute('tabIndex', '-1');
    expect(honeypot.closest('div')).toHaveAttribute('aria-hidden', 'true');
  });

  it('validates required fields and email format before submission', async () => {
    renderWithQuery(<EnquiryForm />);

    const submitBtn = screen.getByRole('button', { name: /Submit Enquiry/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(screen.getByText('Subject is required.')).toBeInTheDocument();
    expect(screen.getByText('Message is required.')).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();

    // Fill invalid email
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'invalid-email' } });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Please provide a valid email address.')).toBeInTheDocument();
  });

  it('prevents double submission by disabling submit while sending (sends only 1 request)', async () => {
    let resolvePromise;
    const delayedPromise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    apiClient.post.mockReturnValue(delayedPromise);

    renderWithQuery(<EnquiryForm />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: 'Ramesh Kulkarni' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'ramesh@example.com' } });
    fireEvent.change(screen.getByLabelText(/Subject/i), { target: { value: 'Membership Drive' } });
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: 'I would like to apply.' } });

    const submitBtn = screen.getByRole('button', { name: /Submit Enquiry/i });

    // Submit form
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledTimes(1);
    });

    // Verify button shows loading state and is disabled
    expect(screen.getByText(/Sending Message.../i)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Resolve API request
    resolvePromise({ success: true, message: 'Enquiry submitted successfully.' });

    await waitFor(() => {
      expect(screen.getByText(/Enquiry submitted successfully/i)).toBeInTheDocument();
    });
  });

  it('clears form fields upon successful submission and shows confirmation', async () => {
    apiClient.post.mockResolvedValueOnce({
      success: true,
      message: 'Thank you! Your enquiry has been submitted successfully.'
    });

    renderWithQuery(<EnquiryForm />);

    const nameInput = screen.getByLabelText(/Your Name/i);
    const emailInput = screen.getByLabelText(/Email Address/i);
    const subjectInput = screen.getByLabelText(/Subject/i);
    const messageInput = screen.getByLabelText(/Message/i);

    fireEvent.change(nameInput, { target: { value: 'Aarav Patel' } });
    fireEvent.change(emailInput, { target: { value: 'aarav@example.com' } });
    fireEvent.change(subjectInput, { target: { value: 'Donation Inquiry' } });
    fireEvent.change(messageInput, { target: { value: 'How can our firm donate to the clean water project?' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Your enquiry has been submitted successfully/i)).toBeInTheDocument();
    });

    // Form inputs must be cleared
    expect(nameInput.value).toBe('');
    expect(emailInput.value).toBe('');
    expect(subjectInput.value).toBe('');
    expect(messageInput.value).toBe('');
  });

  it('preserves typed text and displays friendly error on 429 RATE_LIMITED', async () => {
    apiClient.post.mockRejectedValueOnce({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again in a few minutes.'
    });

    renderWithQuery(<EnquiryForm />);

    const nameInput = screen.getByLabelText(/Your Name/i);
    const emailInput = screen.getByLabelText(/Email Address/i);
    const subjectInput = screen.getByLabelText(/Subject/i);
    const messageInput = screen.getByLabelText(/Message/i);

    fireEvent.change(nameInput, { target: { value: 'Diya Sen' } });
    fireEvent.change(emailInput, { target: { value: 'diya@example.com' } });
    fireEvent.change(subjectInput, { target: { value: 'Fellowship' } });
    fireEvent.change(messageInput, { target: { value: 'Visiting Bangalore next month.' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(screen.getByText('Too many requests, please try again in a few minutes.')).toBeInTheDocument();
    });

    // Form values must remain intact so the user does not lose their typed message
    expect(nameInput.value).toBe('Diya Sen');
    expect(emailInput.value).toBe('diya@example.com');
    expect(subjectInput.value).toBe('Fellowship');
    expect(messageInput.value).toBe('Visiting Bangalore next month.');
  });

  it('preserves typed text and shows friendly message on network error', async () => {
    apiClient.post.mockRejectedValueOnce({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to connect to the server. Please check your internet connection.'
    });

    renderWithQuery(<EnquiryForm />);

    const messageInput = screen.getByLabelText(/Message/i);
    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: 'Vikram Rao' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'vikram@example.com' } });
    fireEvent.change(screen.getByLabelText(/Subject/i), { target: { value: 'Speaker Request' } });
    fireEvent.change(messageInput, { target: { value: 'Available to deliver guest lecture.' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Unable to connect to the server/i)).toBeInTheDocument();
    });

    // Typed message preserved
    expect(messageInput.value).toBe('Available to deliver guest lecture.');
  });
});
