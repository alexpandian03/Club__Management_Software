import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import { RichTextEditor } from '../../components/common/RichTextEditor.jsx';
import { SafeHtml } from '../../components/common/SafeHtml.jsx';
import { ImageUpload } from '../../components/common/ImageUpload.jsx';
import { MultiMediaUpload } from '../../components/common/MultiMediaUpload.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { slugify, validateSlug } from '../../utils/slugify.js';
import { Plus, Trash2, Eye, Edit3, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export const PageFormModal = ({ isOpen, onClose, page = null, onSuccess }) => {
  const toast = useToast();
  const isEditing = Boolean(page?._id);

  const [title, setTitle] = useState(() => page?.title || '');
  const [slug, setSlug] = useState(() => page?.slug || '');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(() => Boolean(page?.slug));
  const [status, setStatus] = useState(() => page?.status || 'Draft');
  const [contentHtml, setContentHtml] = useState(() => page?.contentHtml || '');
  const [activeTab, setActiveTab] = useState('edit'); // 'edit' | 'preview'
  const [heroImageUrl, setHeroImageUrl] = useState(() => page?.heroImageUrl || '');
  const [gallery, setGallery] = useState(() => Array.isArray(page?.gallery) ? page.gallery : []);
  const [buttons, setButtons] = useState(() => Array.isArray(page?.buttons) ? page.buttons : []);
  const [metaTitle, setMetaTitle] = useState(() => page?.seo?.metaTitle || '');
  const [metaDescription, setMetaDescription] = useState(() => page?.seo?.metaDescription || '');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const prevOpenRef = useRef(false);
  const pageId = page?._id;
  useEffect(() => {
    if (isOpen && (!prevOpenRef.current || page?._id !== pageId)) {
      if (page) {
        setTitle(page.title || '');
        setSlug(page.slug || '');
        setIsSlugManuallyEdited(Boolean(page.slug));
        setStatus(page.status || 'Draft');
        setContentHtml(page.contentHtml || '');
        setHeroImageUrl(page.heroImageUrl || '');
        setGallery(Array.isArray(page.gallery) ? page.gallery : []);
        setButtons(Array.isArray(page.buttons) ? page.buttons : []);
        setMetaTitle(page.seo?.metaTitle || '');
        setMetaDescription(page.seo?.metaDescription || '');
      } else {
        setTitle('');
        setSlug('');
        setIsSlugManuallyEdited(false);
        setStatus('Draft');
        setContentHtml('');
        setHeroImageUrl('');
        setGallery([]);
        setButtons([]);
        setMetaTitle('');
        setMetaDescription('');
      }
      setActiveTab('edit');
      setErrors({});
      setIsDirty(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, pageId]);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    setIsDirty(true);
    if (!isSlugManuallyEdited) {
      setSlug(slugify(newTitle));
    }
  };

  const handleSlugChange = (e) => {
    setIsSlugManuallyEdited(true);
    setIsDirty(true);
    setSlug(e.target.value.toLowerCase().trim());
  };

  const handleAddButton = () => {
    setButtons([...buttons, { label: '', url: '' }]);
    setIsDirty(true);
  };

  const handleRemoveButton = (index) => {
    setButtons(buttons.filter((_, i) => i !== index));
    setIsDirty(true);
  };

  const handleButtonChange = (index, field, value) => {
    const updated = [...buttons];
    updated[index] = { ...updated[index], [field]: value };
    setButtons(updated);
    setIsDirty(true);
  };

  const handleRequestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!title.trim()) {
      newErrors.title = 'Page title is required.';
    } else if (title.trim().length > 100) {
      newErrors.title = 'Title cannot exceed 100 characters.';
    }

    if (!slug.trim()) {
      newErrors.slug = 'Slug is required.';
    } else {
      const slugErr = validateSlug(slug);
      if (slugErr) newErrors.slug = slugErr;
    }

    if (!contentHtml.trim()) {
      newErrors.contentHtml = 'Page content is required.';
    }

    if (metaTitle && metaTitle.length > 70) {
      newErrors.metaTitle = 'Meta title cannot exceed 70 characters.';
    }

    if (metaDescription && metaDescription.length > 160) {
      newErrors.metaDescription = 'Meta description cannot exceed 160 characters.';
    }

    const buttonErrors = [];
    buttons.forEach((btn, idx) => {
      const btnErr = {};
      if (!btn.label || !btn.label.trim()) {
        btnErr.label = 'Label is required.';
      } else if (btn.label.length > 50) {
        btnErr.label = 'Label cannot exceed 50 characters.';
      }

      if (!btn.url || !btn.url.trim()) {
        btnErr.url = 'URL is required.';
      } else if (!/^(https?:\/\/|mailto:)/i.test(btn.url.trim())) {
        btnErr.url = 'URL must start with http://, https://, or mailto:';
      }

      if (Object.keys(btnErr).length > 0) {
        buttonErrors[idx] = btnErr;
      }
    });

    if (buttonErrors.length > 0) {
      newErrors.buttons = buttonErrors;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setErrors({});

    const payload = {
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      contentHtml,
      heroImageUrl: heroImageUrl || '',
      gallery,
      buttons: buttons.map((b) => ({ label: b.label.trim(), url: b.url.trim() })),
      seo: {
        metaTitle: metaTitle.trim(),
        metaDescription: metaDescription.trim()
      },
      status
    };

    try {
      if (isEditing) {
        await api.put(`/pages/${page._id}`, payload);
        toast.success('Page updated successfully.');
      } else {
        await api.post('/pages', payload);
        toast.success('Page created successfully.');
      }
      setIsDirty(false);
      onSuccess?.();
      onClose();
    } catch (err) {
      const errCode = err.code || err.response?.data?.error?.code;
      const errMsg = err.message || err.response?.data?.error?.message;

      if (errCode === 'SLUG_EXISTS' || err.status === 409) {
        setErrors((prev) => ({
          ...prev,
          slug: 'A page with this URL slug already exists. Please choose a different slug.'
        }));
      } else if (errCode === 'RESERVED_SLUG' || err.status === 400) {
        setErrors((prev) => ({
          ...prev,
          slug: 'This URL slug is reserved by the system. Please use another slug.'
        }));
      } else {
        toast.error(errMsg || 'Failed to save page. Please check the fields and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full h-[40px] px-3.5 text-[14px] bg-white border rounded-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-colors ${
      hasError ? 'border-red-500 focus:border-red-600 focus:ring-red-200' : 'border-slate-300 focus:border-slate-900'
    }`;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleRequestClose}
        title={isEditing ? 'Edit Page' : 'Create New Page'}
        subtitle="Author public website pages, media galleries, call-to-action buttons, and SEO metadata."
        size="custom"
        maxWidth="1120px"
        bodyClassName="p-0 overflow-hidden flex flex-col flex-1 min-h-0"
      >
        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0 overflow-hidden text-[14px]">
          {/* Independently Scrollable Two-Column Body */}
          <div className="flex-1 min-h-0 overflow-y-auto min-[860px]:overflow-hidden flex flex-col min-[860px]:flex-row">
            {/* LEFT COLUMN (62%) */}
            <div className="w-full min-[860px]:w-[62%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto p-6 space-y-6 bg-white">
              <div className="space-y-[14px]">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  PAGE DETAILS
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  <div>
                    <label htmlFor="page-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Page Title <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="page-title"
                      name="title"
                      value={title}
                      onChange={handleTitleChange}
                      placeholder="e.g. About Our Club"
                      maxLength={100}
                      required
                      className={inputClass(errors.title)}
                    />
                    {errors.title && <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>}
                  </div>

                  <div>
                    <label htmlFor="page-slug" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      URL Slug <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="page-slug"
                      name="slug"
                      value={slug}
                      onChange={handleSlugChange}
                      placeholder="e.g. about-our-club"
                      required
                      className={inputClass(errors.slug)}
                    />
                    <p className="text-xs text-slate-500 mt-1">Public URL: /pages/{slug || 'slug'}</p>
                    {errors.slug && <p className="text-xs text-red-600 font-medium mt-1">{errors.slug}</p>}
                  </div>
                </div>
              </div>

              {/* Content Editor with TipTap and SafeHtml Preview */}
              <div className="space-y-[14px]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    PAGE CONTENT <span className="text-red-500">*</span>
                  </h3>
                  <div className="flex space-x-1 bg-slate-100 border border-slate-200 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setActiveTab('edit')}
                      className={`flex items-center space-x-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        activeTab === 'edit'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('preview')}
                      className={`flex items-center space-x-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        activeTab === 'preview'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                {activeTab === 'edit' ? (
                  <RichTextEditor
                    value={contentHtml}
                    onChange={(val) => {
                      setContentHtml(val);
                      setIsDirty(true);
                    }}
                    minHeight="280px"
                    placeholder="Draft rich page content with headings, lists, links, and Cloudinary images..."
                    error={errors.contentHtml}
                  />
                ) : (
                  <div className="min-h-[280px] p-4 bg-[#F9FAFB] rounded-[10px] border border-dashed border-slate-300">
                    {contentHtml ? (
                      <SafeHtml html={contentHtml} />
                    ) : (
                      <p className="text-sm text-slate-400 italic">No content to preview.</p>
                    )}
                  </div>
                )}
                {errors.contentHtml && (
                  <p className="text-xs text-red-600 font-medium mt-1">{errors.contentHtml}</p>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN (38%, Light Grey Panel) */}
            <div className="w-full min-[860px]:w-[38%] min-[860px]:max-h-[calc(90vh-135px)] min-[860px]:overflow-y-auto bg-[#F9FAFB] p-6 space-y-6 border-t min-[860px]:border-t-0 min-[860px]:border-l border-slate-200">
              {/* 1. PUBLICATION STATUS */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  PUBLICATION
                </h4>
                <div>
                  <label htmlFor="page-status" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Publication Status
                  </label>
                  <select
                    id="page-status"
                    name="status"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setIsDirty(true);
                    }}
                    className={inputClass(false)}
                  >
                    <option value="Draft">Draft (Hidden from public)</option>
                    <option value="Published">Published (Live on public site)</option>
                    {page?.status === 'Archived' && <option value="Archived">Archived</option>}
                  </select>
                </div>
                {status === 'Published' && (
                  <div className="p-2.5 bg-[#F9FAFB] border border-slate-200 rounded-lg text-xs text-slate-600">
                    <span className="font-semibold text-slate-700 block">Live URL:</span>
                    <span className="font-mono text-slate-900 break-all select-all">
                      {`/pages/${slug}`}
                    </span>
                  </div>
                )}
              </div>

              {/* 2. MEDIA & GALLERY */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  MEDIA
                </h4>
                <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                  <ImageUpload
                    label="Hero Image"
                    folder="pages"
                    value={heroImageUrl}
                    onChange={(url) => {
                      setHeroImageUrl(url);
                      setIsDirty(true);
                    }}
                    helperText="JPG, PNG, or WebP up to 5 MB for top banner."
                  />
                </div>
                <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                  <MultiMediaUpload
                    label="Gallery Images"
                    folder="pages"
                    accept="image/jpeg,image/png,image/webp"
                    maxItems={10}
                    value={gallery}
                    onChange={(items) => {
                      setGallery(items);
                      setIsDirty(true);
                    }}
                    helperText="Upload up to 10 photos (JPG, PNG, WebP) up to 5 MB each."
                  />
                </div>
              </div>

              {/* 3. ACTION BUTTONS */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      ACTION BUTTONS
                    </h4>
                    <p className="text-[11px] text-slate-500">Optional CTA links on the page.</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddButton}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add Button
                  </Button>
                </div>

                {buttons.map((btn, idx) => (
                  <div key={idx} className="p-2.5 bg-[#F9FAFB] rounded-lg border border-slate-200 space-y-2 relative">
                    <button
                      type="button"
                      onClick={() => handleRemoveButton(idx)}
                      className="absolute top-2 right-2 p-1 text-slate-400 hover:text-red-600 transition-colors"
                      title="Remove button"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="pr-6 space-y-2">
                      <div>
                        <input
                          placeholder="Button Label (e.g. Join Us)"
                          value={btn.label}
                          onChange={(e) => handleButtonChange(idx, 'label', e.target.value)}
                          maxLength={50}
                          className="w-full h-[36px] px-3 text-xs rounded-[10px] border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                        {errors.buttons?.[idx]?.label && (
                          <p className="text-[11px] text-red-600 mt-0.5">{errors.buttons[idx].label}</p>
                        )}
                      </div>
                      <div>
                        <input
                          placeholder="URL (https://... or mailto:...)"
                          value={btn.url}
                          onChange={(e) => handleButtonChange(idx, 'url', e.target.value)}
                          className="w-full h-[36px] px-3 text-xs rounded-[10px] border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                        {errors.buttons?.[idx]?.url && (
                          <p className="text-[11px] text-red-600 mt-0.5">{errors.buttons[idx].url}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 4. SEO CONFIGURATION */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  SEARCH ENGINE OPTIMIZATION (SEO)
                </h4>
                <div>
                  <label htmlFor="page-meta-title" className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta Title
                  </label>
                  <input
                    id="page-meta-title"
                    value={metaTitle}
                    onChange={(e) => {
                      setMetaTitle(e.target.value);
                      setIsDirty(true);
                    }}
                    maxLength={70}
                    placeholder="Custom title tag for search engines"
                    className={inputClass(errors.metaTitle)}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">{metaTitle.length} / 70 characters</p>
                  {errors.metaTitle && <p className="text-xs text-red-600 mt-0.5">{errors.metaTitle}</p>}
                </div>

                <div>
                  <label htmlFor="page-meta-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta Description
                  </label>
                  <textarea
                    id="page-meta-desc"
                    rows={2}
                    value={metaDescription}
                    onChange={(e) => {
                      setMetaDescription(e.target.value);
                      setIsDirty(true);
                    }}
                    maxLength={160}
                    placeholder="Brief summary for search engine snippets"
                    className="w-full px-3 py-2 text-xs rounded-[10px] border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">{metaDescription.length} / 160 characters</p>
                  {errors.metaDescription && <p className="text-xs text-red-600 mt-0.5">{errors.metaDescription}</p>}
                </div>
              </div>
            </div>
          </div>

          {/* STICKY FOOTER */}
          <div className="h-[60px] px-6 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
            <p className="text-[13px] text-slate-500">
              All fields saved locally until you {isEditing ? 'update' : 'create'}.
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={handleRequestClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              >
                {isSubmitting ? 'Saving...' : isEditing ? 'Update Page' : 'Create Page'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          setIsDirty(false);
          onClose();
        }}
        title="Discard Unsaved Changes?"
        message="You have unsaved changes in this page. Are you sure you want to discard them and exit?"
        confirmLabel="Discard Changes"
        variant="danger"
      />
    </>
  );
};

export default PageFormModal;
