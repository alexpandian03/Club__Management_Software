import React from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import Button from './Button.jsx';
import Input from './Input.jsx';

export const GuestsBuilder = ({
  title = 'Guests',
  subtitle = 'Non-member attendees or invited dignitaries.',
  value = [],
  onChange,
  disabled = false,
  maxRows = 20,
  error = ''
}) => {
  const handleAdd = () => {
    if (value.length >= maxRows || disabled) return;
    onChange([...value, { name: '', designation: '', organization: '', invitedBy: '' }]);
  };

  const handleRemove = (index) => {
    if (disabled) return;
    onChange(value.filter((_, idx) => idx !== index));
  };

  const handleChange = (index, field, val) => {
    if (disabled) return;
    const updated = value.map((row, idx) => {
      if (idx === index) {
        return { ...row, [field]: val };
      }
      return row;
    });
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider">
            {title} ({value.length}/{maxRows})
          </label>
          {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
        </div>
        {value.length < maxRows && !disabled && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAdd}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Add {title.replace(/s$/, '')}
          </Button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-red-600 bg-red-50 p-2 rounded">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {value.length === 0 ? (
        <div className="text-xs text-neutral-400 italic p-3 border border-dashed border-neutral-200 rounded-lg text-center">
          No records added yet. Click &quot;Add {title.replace(/s$/, '')}&quot; to add entries.
        </div>
      ) : (
        <div className="space-y-3">
          {value.map((guest, index) => (
            <div
              key={index}
              className="p-3 border border-neutral-200 rounded-lg bg-neutral-50 relative group transition-colors"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. John Doe"
                    value={guest.name || ''}
                    onChange={(e) => handleChange(index, 'name', e.target.value)}
                    disabled={disabled}
                    maxLength={100}
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Designation
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Past Secretary"
                    value={guest.designation || ''}
                    onChange={(e) => handleChange(index, 'designation', e.target.value)}
                    disabled={disabled}
                    maxLength={100}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Organization
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Rotary District 3190"
                    value={guest.organization || ''}
                    onChange={(e) => handleChange(index, 'organization', e.target.value)}
                    disabled={disabled}
                    maxLength={100}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Invited By
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Rtn. Arvind"
                    value={guest.invitedBy || ''}
                    onChange={(e) => handleChange(index, 'invitedBy', e.target.value)}
                    disabled={disabled}
                    maxLength={100}
                  />
                </div>
              </div>

              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="absolute top-2 right-2 p-1 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                  title="Remove record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GuestsBuilder;
