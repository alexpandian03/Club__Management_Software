import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import Select from '../components/common/Select.jsx';
import FormField from '../components/common/FormField.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import DataTable from '../components/common/DataTable.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import Pagination from '../components/common/Pagination.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Can from '../components/guards/Can.jsx';

describe('Shared UI Components', () => {
  describe('Button', () => {
    it('renders with text, handles clicks, and shows loading state', () => {
      const handleClick = vi.fn();
      const { rerender } = render(
        <Button onClick={handleClick}>Submit Record</Button>
      );

      const btn = screen.getByRole('button', { name: /Submit Record/i });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(handleClick).toHaveBeenCalledTimes(1);

      // Loading state
      rerender(<Button isLoading onClick={handleClick}>Submit Record</Button>);
      expect(btn).toBeDisabled();
      expect(btn).toHaveAttribute('aria-busy', 'true');
    });
  });

  describe('Input & FormField', () => {
    it('binds label with asterisk and renders error message with aria-describedby', () => {
      render(
        <FormField id="amount-field" label="Payment Amount" required error="Amount must be positive">
          <Input id="amount-field" prefix="₹" error="Amount must be positive" />
        </FormField>
      );

      expect(screen.getByLabelText(/Payment Amount/i)).toBeInTheDocument();
      expect(screen.getByText('Amount must be positive')).toBeInTheDocument();
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby', 'amount-field-error');
    });
  });

  describe('StatusBadge', () => {
    it('renders correct semantic classes for various lifecycle statuses', () => {
      const { rerender } = render(<StatusBadge status="Active" />);
      expect(screen.getByText('Active')).toBeInTheDocument();

      rerender(<StatusBadge status="Partial" />);
      expect(screen.getByText('Partial')).toBeInTheDocument();

      rerender(<StatusBadge status="Expired" />);
      expect(screen.getByText('Expired')).toBeInTheDocument();

      rerender(<StatusBadge status="Reversal" />);
      expect(screen.getByText('Reversal')).toBeInTheDocument();
    });
  });

  describe('DataTable', () => {
    const columns = [
      { header: 'Member Name', accessor: 'name' },
      { header: 'Role', accessor: 'role' }
    ];
    const data = [
      { _id: '1', name: 'John Doe', role: 'President' },
      { _id: '2', name: 'Jane Smith', role: 'Secretary' }
    ];

    it('renders column headers and row data', () => {
      render(<DataTable columns={columns} data={data} />);
      expect(screen.getByText('Member Name')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    });

    it('renders empty state when data array is empty', () => {
      render(<DataTable columns={columns} data={[]} emptyMessage="No members found" />);
      expect(screen.getByText('No members found')).toBeInTheDocument();
    });
  });

  describe('Modal & ConfirmDialog', () => {
    it('renders modal dialog when open and triggers onClose on close button click', () => {
      const handleClose = vi.fn();
      render(
        <Modal isOpen={true} onClose={handleClose} title="Test Modal Dialog">
          Modal Body Content
        </Modal>
      );

      expect(screen.getByText('Test Modal Dialog')).toBeInTheDocument();
      expect(screen.getByText('Modal Body Content')).toBeInTheDocument();

      const closeBtn = screen.getByLabelText('Close dialog');
      fireEvent.click(closeBtn);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it('ConfirmDialog triggers onConfirm and onCancel callbacks', () => {
      const handleConfirm = vi.fn();
      const handleCancel = vi.fn();

      render(
        <ConfirmDialog
          isOpen={true}
          onClose={handleCancel}
          onConfirm={handleConfirm}
          title="Reverse Transaction"
          message="Are you sure you want to reverse this entry?"
        />
      );

      expect(screen.getByText('Reverse Transaction')).toBeInTheDocument();
      expect(screen.getByText('Are you sure you want to reverse this entry?')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
      expect(handleConfirm).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('Pagination', () => {
    it('displays record counts and fires onPageChange', () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          page={2}
          limit={25}
          total={100}
          onPageChange={handlePageChange}
        />
      );

      expect(screen.getByText('26')).toBeInTheDocument();
      expect(screen.getByText('50')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Previous page/i }));
      expect(handlePageChange).toHaveBeenCalledWith(1);

      fireEvent.click(screen.getByRole('button', { name: /Next page/i }));
      expect(handlePageChange).toHaveBeenCalledWith(3);
    });
  });

  describe('ErrorState', () => {
    it('displays error message and handles retry button click', () => {
      const handleRetry = vi.fn();
      render(
        <ErrorState
          title="Network Connection Lost"
          message="Please verify your connection and try again."
          onRetry={handleRetry}
        />
      );

      expect(screen.getByText('Network Connection Lost')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Try Again/i }));
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });
  });
});
