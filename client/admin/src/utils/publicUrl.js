/**
 * Resolves public website URLs from the Admin Portal.
 * In local Vite development, Admin runs on port 5173 while the Public Website runs on port 5174.
 * In production (or when VITE_PUBLIC_SITE_URL is set), resolves to the configured or same-origin URL.
 */
export const getPublicSiteBaseUrl = () => {
  if (import.meta.env.VITE_PUBLIC_SITE_URL) {
    return import.meta.env.VITE_PUBLIC_SITE_URL.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `${window.location.protocol}//${window.location.hostname}:5174`;
  }
  return '';
};

export const getPublicPageUrl = (path = '') => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getPublicSiteBaseUrl()}${normalizedPath}`;
};
