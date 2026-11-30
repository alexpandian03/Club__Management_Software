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

// Cloudinary domain guard for images
if (DOMPurify && typeof DOMPurify.addHook === 'function') {
  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'img') {
      const src = node.getAttribute('src') || '';
      if (!src.startsWith('https://res.cloudinary.com/')) {
        node.remove();
      }
    }
    if (data.tagName === 'a') {
      const href = node.getAttribute('href') || '';
      if (href.startsWith('http://') || href.startsWith('https://')) {
        node.setAttribute('rel', 'noopener noreferrer');
        node.setAttribute('target', '_blank');
      }
    }
  });
}

/**
 * SafeHtml renders sanitized rich-text HTML using DOMPurify.
 * - Allowed tags match server sanitizer exactly
 * - No style attributes or scripts
 * - Images only from https://res.cloudinary.com/
 * - Zero dangerouslySetInnerHTML anywhere else in the application
 */
export const SafeHtml = ({ html, className = '' }) => {
  const sanitized = useMemo(() => {
    if (!html || typeof html !== 'string') return '';
    if (!DOMPurify || typeof DOMPurify.sanitize !== 'function') return '';
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
    });
  }, [html]);

  if (!sanitized) return null;

  return (
    <div
      className={`prose prose-sm max-w-none text-neutral-800 break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
};

export default SafeHtml;
