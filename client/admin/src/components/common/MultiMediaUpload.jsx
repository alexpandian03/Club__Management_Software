import React, { useState, useRef } from 'react';
import { Upload, X, FileText, Image as ImageIcon, Loader2, AlertCircle } from 'lucide-react';
import api from '../../services/api.js';
import Button from './Button.jsx';

export const MultiMediaUpload = ({
  value = [],
  onChange,
  folder = 'projects',
  label = 'Attachments',
  helperText = 'Up to 5 MB per file. JPG, PNG, WebP or PDF.',
  accept = 'image/jpeg,image/png,image/webp,application/pdf',
  maxItems = 10,
  disabled = false,
  error = ''
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');

    if (value.length >= maxItems) {
      setUploadError(`Maximum of ${maxItems} items allowed.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setUploadError('File size exceeds 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);

    setIsUploading(true);
    try {
      const res = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const serverUrl = res.data?.data?.url;
      if (serverUrl) {
        onChange([...value, serverUrl]);
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to upload file');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemove = (indexToRemove) => {
    if (disabled) return;
    onChange(value.filter((_, idx) => idx !== indexToRemove));
  };

  const isImage = (url) => {
    return /\.(jpg|jpeg|png|webp)($|\?)/i.test(url);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider">
          {label} ({value.length}/{maxItems})
        </label>
        {value.length < maxItems && !disabled && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            icon={isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          >
            {isUploading ? 'Uploading...' : 'Upload File'}
          </Button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={disabled || isUploading}
        className="hidden"
      />

      {helperText && <p className="text-xs text-neutral-500">{helperText}</p>}

      {(uploadError || error) && (
        <div className="flex items-center gap-1.5 text-xs text-red-600 bg-red-50 p-2 rounded">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{uploadError || error}</span>
        </div>
      )}

      {/* Grid of uploaded items */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
          {value.map((url, index) => {
            const fileName = url.split('/').pop() || `File ${index + 1}`;
            const image = isImage(url);

            return (
              <div
                key={url + index}
                className="group relative border border-neutral-200 rounded-lg p-2 bg-neutral-50 flex items-center gap-2 overflow-hidden hover:border-neutral-300 transition-colors"
              >
                {image ? (
                  <img
                    src={url}
                    alt={fileName}
                    className="w-10 h-10 rounded object-cover flex-shrink-0 bg-neutral-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded bg-brand-50 text-brand-600 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0 pr-4">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-neutral-800 hover:text-brand-600 truncate block"
                    title={fileName}
                  >
                    {fileName}
                  </a>
                  <span className="text-[10px] text-neutral-500 uppercase">{image ? 'Image' : 'Document'}</span>
                </div>

                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    className="absolute top-1 right-1 p-1 rounded-full text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Remove item"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MultiMediaUpload;
