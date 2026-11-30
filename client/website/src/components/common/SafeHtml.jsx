import React, { useMemo } from 'react';
import dompurifyFactory from 'dompurify';

const DOMPurify =
  typeof window !== 'undefined'
    ? typeof dompurifyFactory === 'function'
      ? dompurifyFactory(window)
      : dompurifyFactory
    : dompurifyFactory;

const ALLOWED_TAGS = [
  'p', 'br', 'b', 'i', 'strong', 'em', 'strike', 's', 'u',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'blockquote', 'code', 'pre',
  'a', 'img', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
];

const ALLOWED_ATTR = ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan'];

const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
const expectedCloudinaryPrefix = cloudName
  ? `https://res.cloudinary.com/${cloudName}/`
  : 'https://res.cloudinary.com/';

// Configure DOMPurify hooks
if (DOMPurify && typeof DOMPurify.addHook === 'function') {
  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'img') {
      const src = node.getAttribute('src') || '';
      if (!src.startsWith(expectedCloudinaryPrefix)) {
        node.remove();
      }
    }
    if (data.tagName === 'a') {
      const href = (node.getAttribute('href') || '').trim();
      // Allow only http, https, and mailto
      if (/^(https?:\/\/|mailto:)/i.test(href)) {
        node.setAttribute('rel', 'noopener noreferrer');
        if (/^https?:\/\//i.test(href)) {
          node.setAttribute('target', '_blank');
        }
      } else {
        node.removeAttribute('href');
      }
    }
  });
}

/**
 * SafeHtml renders sanitized rich-text HTML using DOMPurify.
 * - Allowed tags match server sanitizer
 * - No style attributes or script/iframe tags
 * - Images only from https://res.cloudinary.com/<our cloud name>/
 * - External links forced to rel="noopener noreferrer" and target="_blank"
 */
export const SafeHtml = ({ html, className = '' }) => {
  const sanitized = useMemo(() => {
    if (!html || typeof html !== 'string') return '';
    if (!DOMPurify || typeof DOMPurify.sanitize !== 'function') return '';
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      FORBID_ATTR: ['style'],
      FORBID_TAGS: ['iframe', 'script', 'style'],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
    });
  }, [html]);

  if (!sanitized) return null;

  return (
    <div
      className={`prose prose-slate max-w-none text-slate-800 break-words leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
};

export default SafeHtml;
