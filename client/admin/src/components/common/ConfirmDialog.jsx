import React from 'react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';

export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmText = 'Confirm',
  confirmLabel,
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false
}) => {
  const finalConfirmText = confirmLabel || confirmText;
  let icon = <AlertTriangle className="w-6 h-6 text-red-600 shrink-0" />;
  let confirmBtnVariant = 'danger';

  if (variant === 'warning') {
    icon = <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />;
    confirmBtnVariant = 'primary';
  } else if (variant === 'info' || variant === 'primary') {
    icon = <Info className="w-6 h-6 text-navy-800 shrink-0" />;
    confirmBtnVariant = 'primary';
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            {cancelText}
          </Button>
          <Button
            variant={confirmBtnVariant}
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {finalConfirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3.5 py-1">
        {icon}
        <div className="flex-1 text-xs text-slate-600 leading-relaxed">
          {message}
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
