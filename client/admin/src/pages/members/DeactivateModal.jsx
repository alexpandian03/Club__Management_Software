import React, { useState } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import api from '../../services/api.js';
import { AlertCircle, UserMinus } from 'lucide-react';

const REASON_PRESETS = [
  'Resigned',
  'Relocated',
  'Membership lapsed',
  'Deceased',
  'Other'
];

export const DeactivateModal = ({
  isOpen,
  onClose,
  member,
  onSuccess
}) => {
  const { addToast } = useToast();
  const [reasonPreset, setReasonPreset] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !member) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');

    if (!reasonPreset) {
      setError('Please select a reason for deactivation.');
      return;
    }

    const trimmedNote = note.trim();
    if (reasonPreset === 'Other' && (!trimmedNote || trimmedNote.length < 5)) {
      setError('Please provide a specific note of at least 5 characters when selecting Other.');
      return;
    }

    const finalReason = trimmedNote
      ? (reasonPreset === 'Other'
          ? (trimmedNote.toLowerCase().startsWith('other') ? trimmedNote : `Other: ${trimmedNote}`)
          : `${reasonPreset}: ${trimmedNote}`)
      : reasonPreset;

    if (finalReason.length > 300) {
      setError('Deactivation reason cannot exceed 300 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/members/${member._id}/deactivate`, {
        deactivationReason: finalReason
      });

      addToast({
        type: 'success',
        title: 'Member Deactivated',
        message: `${member.firstName} ${member.lastName} has been moved to Deactivated status.`
      });

      setReasonPreset('');
      setNote('');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err.code === 'MEMBER_ALREADY_DEACTIVATED' || err.status === 422) {
        setError('This member is already deactivated.');
      } else {
        setError(err.message || 'Failed to deactivate member. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setReasonPreset('');
      setNote('');
      setError('');
      onClose();
    }
  };

  const isFormValid =
    Boolean(reasonPreset) &&
    (reasonPreset !== 'Other' || note.trim().length >= 5);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Deactivate member: ${member.firstName} ${member.lastName}`}
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={isSubmitting || !isFormValid}
          >
            Deactivate member
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Instructional copy per requirement 3 */}
        <div className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
          <UserMinus className="w-5 h-5 shrink-0 text-slate-600 mt-0.5" />
          <div className="text-xs leading-relaxed text-slate-600">
            The member is hidden from the website and from new assignments. Payment, attendance and project history are kept. You can restore the member later.
          </div>
        </div>

        <div>
          <label htmlFor="deactivation-preset" className="block text-xs font-semibold text-slate-700 mb-1">
            Reason <span className="text-red-500">*</span>
          </label>
          <Select
            id="deactivation-preset"
            value={reasonPreset}
            onChange={(e) => {
              setReasonPreset(e.target.value);
              if (error) setError('');
            }}
            disabled={isSubmitting}
            className="w-full text-xs"
          >
            <option value="">Select a reason...</option>
            {REASON_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="deactivation-note" className="block text-xs font-semibold text-slate-700 mb-1">
            Additional Note {reasonPreset === 'Other' ? <span className="text-red-500">*</span> : <span className="text-slate-400 font-normal">(optional)</span>}
          </label>
          <textarea
            id="deactivation-note"
            rows={3}
            value={note}
            onChange={(e) => {
              const val = e.target.value;
              setNote(val);
              if (!reasonPreset) {
                const matched = REASON_PRESETS.find(p => p !== 'Other' && val.toLowerCase().includes(p.toLowerCase()));
                setReasonPreset(matched || 'Other');
              }
              if (error) setError('');
            }}
            placeholder="e.g. Relocated out of jurisdiction, resigned membership, or sabbatical..."
            maxLength={250}
            disabled={isSubmitting}
            className={`w-full px-3 py-2 text-xs rounded-md border transition-colors focus:outline-none focus:ring-1 ${
              error && reasonPreset === 'Other' && !note.trim()
                ? 'border-red-300 focus:border-red-500 focus:ring-red-500 bg-red-50/20'
                : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900 bg-white'
            }`}
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
            <span>{reasonPreset === 'Other' ? 'Required (min 5 chars)' : 'Optional'}</span>
            <span>{note.length}/250</span>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 mt-2 text-xs text-red-600" role="alert">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default DeactivateModal;
