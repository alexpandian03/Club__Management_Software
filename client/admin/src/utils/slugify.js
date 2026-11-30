export const RESERVED_SLUGS = Object.freeze([
  'admin',
  'api',
  'login',
  'news',
  'projects',
  'members',
  'meetings',
  'contact',
  'about',
  'pages'
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Transforms a human-readable title into a URL-safe slug.
 * Trims, converts to lowercase, replaces non-alphanumeric characters with hyphens,
 * and collapses multiple hyphens into single hyphens.
 */
export const slugify = (text = '') => {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

/**
 * Validates whether a slug matches requirements and is not reserved.
 */
export const validateSlug = (slug = '') => {
  const trimmed = String(slug).toLowerCase().trim();
  if (!trimmed) {
    return 'Slug cannot be empty.';
  }
  if (!SLUG_REGEX.test(trimmed)) {
    return 'Slug must consist only of lowercase alphanumeric characters and single hyphens.';
  }
  if (RESERVED_SLUGS.includes(trimmed)) {
    return `"${trimmed}" is a reserved system URL and cannot be used.`;
  }
  return null;
};
