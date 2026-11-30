import sanitizeHtml from 'sanitize-html';
import { isValidCloudinaryUrl } from './cloudinaryHelper.js';

/**
 * Server-Side TipTap Rich-Text HTML Sanitizer
 *
 * Rules:
 * - Allow only standard TipTap semantic tags
 * - Image sources strictly restricted to https://res.cloudinary.com/
 * - Link schemes restricted to http, https, mailto
 * - Disallow style attributes, scripts, iframes, and all event handlers (e.g. onerror, onload)
 */
export const sanitizeTipTapHtml = (dirtyHtml) => {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') {
    return '';
  }

  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
      'p',
      'br',
      'b',
      'i',
      'strong',
      'em',
      'strike',
      's',
      'u',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'blockquote',
      'code',
      'pre',
      'a',
      'img',
      'hr',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td'
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['https']
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || '';
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        return {
          tagName: 'a',
          attribs: {
            ...attribs,
            ...(isExternal ? { rel: 'noopener noreferrer' } : {})
          }
        };
      }
    },
    exclusiveFilter: (frame) => {
      // Discard img tags that do NOT load from approved Cloudinary account
      if (frame.tag === 'img') {
        const src = frame.attribs?.src || '';
        return !isValidCloudinaryUrl(src);
      }
      return false;
    }
  });
};
