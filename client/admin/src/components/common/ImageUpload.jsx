import React, { useState, useRef } from 'react';
import { Upload, X, RefreshCw, AlertCircle, Image as ImageIcon } from 'lucide-react';
import api from '../../services/api.js';
import Button from './Button.jsx';

/**
 * ImageUpload Component
 * Enforces client-side validation:
 * - Allowed types: image/jpeg, image/png, image/webp
 * - Max size: 5 MB (5 * 1024 * 1024 bytes)
 * Handles preview, progress state, replace, and remove.
 * Uploads via POST /api/v1/uploads with folder param.
 */
export const ImageUpload = ({
  value = '',
  onChange,
  folder = 'members',
  label = 'Photo',
  helperText = 'JPG, PNG, or WebP up to 5 MB.',
  disabled = false,
  error = ''
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(value);
  const [imageLoadError, setImageLoadError] = useState(false);
  const fileInputRef = useRef(null);

  // Synchronize internal preview when external value changes
  React.useEffect(() => {
    setPreviewUrl(value);
    setImageLoadError(false);
  }, [value]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');

    // 1. Client-side mime type validation
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Invalid file format. Only JPG, PNG, and WebP images are allowed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // 2. Client-side size check (5 MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setUploadError('File size exceeds 5 MB. Please select a smaller image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // 3. Temporary local preview
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);
    setImageLoadError(false);

    // 4. Upload to server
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
        setPreviewUrl(serverUrl);
        onChange?.(serverUrl);
      } else {
        throw new Error('Upload response missing image URL.');
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to upload image. Please try again.');
      setPreviewUrl(value); // revert to previous value
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemove = () => {
    setPreviewUrl('');
    setUploadError('');
    setImageLoadError(false);
    onChange?.('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTriggerSelect = () => {
    if (!disabled && !isUploading) {
      fileInputRef.current?.click();
    }
  };

  const displayError = error || uploadError;

  return (
    <div className="w-full">
      {label && (
        <span className="block text-xs font-semibold text-slate-700 mb-1.5">
          {label}
        </span>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        disabled={disabled || isUploading}
        className="hidden"
        aria-label="Upload file"
      />

      {previewUrl ? (
        // Preview State with Replace and Remove
        <div className="flex items-center gap-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <div className="w-16 h-16 rounded-md overflow-hidden bg-slate-200 shrink-0 border border-slate-300 flex items-center justify-center">
            {imageLoadError ? (
              <div className="flex flex-col items-center justify-center text-slate-400 p-1 text-center" title="Image failed to load">
                <ImageIcon className="w-6 h-6 mb-0.5" />
                <span className="text-[9px] text-slate-500 font-medium leading-tight">Unavailable</span>
              </div>
            ) : (
              <img
                src={previewUrl}
                alt="Uploaded preview"
                className="w-full h-full object-cover"
                onError={() => setImageLoadError(true)}
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-slate-800 truncate">
              {isUploading ? 'Uploading image...' : 'Image uploaded'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{helperText}</p>

            <div className="flex items-center gap-2 mt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleTriggerSelect}
                disabled={disabled || isUploading}
                icon={RefreshCw}
              >
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={disabled || isUploading}
                icon={X}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        // Empty Dropzone
        <div
          onClick={handleTriggerSelect}
          className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors ${
            displayError
              ? 'border-red-300 bg-red-50/30 hover:border-red-400'
              : 'border-slate-300 hover:border-navy-600 bg-slate-50 hover:bg-slate-100/50'
          } ${disabled || isUploading ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <div className="flex flex-col items-center justify-center">
            {isUploading ? (
              <RefreshCw className="w-8 h-8 text-navy-800 animate-spin mb-2" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-navy-50 text-navy-800 flex items-center justify-center mb-2">
                <Upload className="w-5 h-5" />
              </div>
            )}
            <p className="text-xs font-semibold text-slate-800">
              {isUploading ? 'Uploading to storage...' : 'Click to upload image'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{helperText}</p>
          </div>
        </div>
      )}

      {displayError && (
        <div className="flex items-center gap-1.5 mt-1.5 text-xs text-red-600" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  );
};

export default ImageUpload;
