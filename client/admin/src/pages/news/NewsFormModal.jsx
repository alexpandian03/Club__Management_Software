import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import { RichTextEditor } from '../../components/common/RichTextEditor.jsx';
import { SafeHtml } from '../../components/common/SafeHtml.jsx';
import { ImageUpload } from '../../components/common/ImageUpload.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { slugify, validateSlug } from '../../utils/slugify.js';
import { formatDate } from '../../utils/formatters.js';
import { Eye, Edit3, Loader2, X, Plus } from 'lucide-react';
import api from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export const NewsFormModal = ({ isOpen, onClose, article = null, onSuccess }) => {
  const toast = useToast();
  const { user } = useAuth();
  const isEditing = Boolean(article?._id);

  const [title, setTitle] = useState(() => article?.title || '');
  const [slug, setSlug] = useState(() => article?.slug || '');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(() => Boolean(article?.slug));
  const [category, setCategory] = useState(() => article?.category || 'News');
  const [featuredImageUrl, setFeaturedImageUrl] = useState(() => article?.featuredImageUrl || '');
  const [contentHtml, setContentHtml] = useState(() => article?.contentHtml || '');
  const [tags, setTags] = useState(() => Array.isArray(article?.tags) ? article.tags : []);
  const [tagInput, setTagInput] = useState('');
  const [status, setStatus] = useState(() => article?.status || 'Draft');
  const [activeTab, setActiveTab] = useState('edit'); // 'edit' | 'preview'

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const prevOpenRef = useRef(false);
  const articleId = article?._id;
  useEffect(() => {
    if (isOpen && (!prevOpenRef.current || article?._id !== articleId)) {
      if (article) {
        setTitle(article.title || '');
        setSlug(article.slug || '');
        setIsSlugManuallyEdited(Boolean(article.slug));
        setCategory(article.category || 'News');
        setFeaturedImageUrl(article.featuredImageUrl || '');
        setContentHtml(article.contentHtml || '');
        setTags(Array.isArray(article.tags) ? article.tags : []);
        setStatus(article.status || 'Draft');
      } else {
        setTitle('');
        setSlug('');
        setIsSlugManuallyEdited(false);
        setCategory('News');
        setFeaturedImageUrl('');
        setContentHtml('');
        setTags([]);
        setStatus('Draft');
      }
      setTagInput('');
      setActiveTab('edit');
      setErrors({});
      setIsDirty(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, articleId]);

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

  const handleAddTag = () => {
    const cleanTag = tagInput.trim().toLowerCase();
    if (!cleanTag) return;

    if (cleanTag.length > 30) {
      setErrors((prev) => ({ ...prev, tags: 'Tags cannot exceed 30 characters.' }));
      return;
    }

    if (tags.length >= 10) {
      setErrors((prev) => ({ ...prev, tags: 'Maximum 10 tags allowed.' }));
      return;
    }

    if (tags.includes(cleanTag)) {
      setTagInput('');
      return;
    }

    setTags([...tags, cleanTag]);
    setTagInput('');
    setIsDirty(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.tags;
      return next;
    });
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setTags(tags.filter((t) => t !== tagToRemove));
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
      newErrors.title = 'Title is required.';
    } else if (title.trim().length > 120) {
      newErrors.title = 'Title cannot exceed 120 characters.';
    }

    if (!slug.trim()) {
      newErrors.slug = 'Slug is required.';
    } else {
      const slugErr = validateSlug(slug);
      if (slugErr) newErrors.slug = slugErr;
    }

    if (!category.trim()) {
      newErrors.category = 'Category is required.';
    } else if (category.trim().length > 40) {
      newErrors.category = 'Category cannot exceed 40 characters.';
    }

    if (!contentHtml.trim()) {
      newErrors.contentHtml = 'Article content is required.';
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
      category: category.trim(),
      featuredImageUrl: featuredImageUrl || '',
      contentHtml,
      tags,
      status
    };

    try {
      if (isEditing) {
        await api.put(`/news/${article._id}`, payload);
        toast.success('News article updated successfully.');
      } else {
        await api.post('/news', payload);
        toast.success('News article created successfully.');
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
          slug: 'An article with this URL slug already exists. Please choose a different slug.'
        }));
      } else if (errCode === 'RESERVED_SLUG' || err.status === 400) {
        setErrors((prev) => ({
          ...prev,
          slug: 'This URL slug is reserved by the system. Please use another slug.'
        }));
      } else {
        toast.error(errMsg || 'Failed to save news article. Please verify fields.');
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
        title={isEditing ? 'Edit News Article' : 'Create News Article'}
        subtitle="Write announcements, assign categories and tags, and manage publication status."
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
                  ARTICLE DETAILS
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                  <div>
                    <label htmlFor="news-title" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      Article Title <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="news-title"
                      name="title"
                      value={title}
                      onChange={handleTitleChange}
                      placeholder="e.g. Annual Charity Gala Announced"
                      maxLength={120}
                      required
                      className={inputClass(errors.title)}
                    />
                    {errors.title && <p className="text-xs text-red-600 font-medium mt-1">{errors.title}</p>}
                  </div>

                  <div>
                    <label htmlFor="news-slug" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                      URL Slug <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="news-slug"
                      name="slug"
                      value={slug}
                      onChange={handleSlugChange}
                      placeholder="e.g. annual-charity-gala-announced"
                      required
                      className={inputClass(errors.slug)}
                    />
                    <p className="text-xs text-slate-500 mt-1">Public URL: /news/{slug || 'slug'}</p>
                    {errors.slug && <p className="text-xs text-red-600 font-medium mt-1">{errors.slug}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="news-category" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Category <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="news-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setIsDirty(true);
                    }}
                    placeholder="e.g. News, Event, Fellowship"
                    maxLength={40}
                    className={inputClass(errors.category)}
                  />
                  {errors.category && <p className="text-xs text-red-600 font-medium mt-1">{errors.category}</p>}
                </div>
              </div>

              {/* Article Content */}
              <div className="space-y-[14px]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    ARTICLE CONTENT <span className="text-red-500">*</span>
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
                    placeholder="Draft news story with formatted text, quotes, and links..."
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
              {/* 1. PUBLICATION STATUS & AUTHOR */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  PUBLICATION
                </h4>
                <div>
                  <label htmlFor="news-status" className="block text-[14px] font-semibold text-slate-800 mb-1.5 select-none">
                    Publication Status
                  </label>
                  <select
                    id="news-status"
                    name="status"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setIsDirty(true);
                    }}
                    className={inputClass(false)}
                  >
                    <option value="Draft">Draft (Internal only)</option>
                    <option value="Published">Published (Live)</option>
                    {article?.status === 'Archived' && <option value="Archived">Archived</option>}
                  </select>
                </div>

                <div className="p-3 bg-[#F9FAFB] border border-slate-200 rounded-lg text-xs text-slate-600 space-y-0.5">
                  <div>
                    <span className="font-semibold text-slate-700">Author: </span>
                    <span>{article?.authorId?.name || article?.authorName || user?.email || 'Current User'}</span>
                  </div>
                  {article?.publishedAt && (
                    <div className="text-[11px] text-slate-500">
                      Published: {formatDate(article.publishedAt)}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. FEATURED IMAGE */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px]">
                <ImageUpload
                  label="Featured Image"
                  folder="news"
                  value={featuredImageUrl}
                  onChange={(url) => {
                    setFeaturedImageUrl(url);
                    setIsDirty(true);
                  }}
                  helperText="Main cover image for the news feed (JPG, PNG, WebP up to 5 MB)."
                />
              </div>

              {/* 3. TAGS */}
              <div className="p-4 bg-white border border-slate-200 rounded-[10px] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    TAGS
                  </h4>
                  <span className="text-xs text-slate-500 font-medium">{tags.length} / 10</span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    placeholder="Type tag and press Enter"
                    maxLength={30}
                    className="flex-1 h-[38px] px-3 text-[13px] bg-white border border-slate-300 rounded-[10px] focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddTag}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add
                  </Button>
                </div>
                {errors.tags && <p className="text-xs text-red-600">{errors.tags}</p>}

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1.5 text-slate-400 hover:text-red-600 focus:outline-none"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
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
                {isSubmitting ? 'Saving...' : isEditing ? 'Update Article' : 'Create Article'}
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
        message="You have unsaved changes in this news article. Are you sure you want to discard them?"
        confirmLabel="Discard Changes"
        variant="danger"
      />
    </>
  );
};

export default NewsFormModal;
