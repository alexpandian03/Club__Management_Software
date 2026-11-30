/**
 * URL validation utilities for the Public Website
 * Strictly rejects javascript:, data:, and insecure protocols.
 */

export const isValidExternalUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  // Only accept http:, https:, or mailto:
  return /^(https?:\/\/|mailto:)/i.test(trimmed);
};

export const isGoogleMapsEmbedUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://www.google.com/maps/embed');
};

export const sanitizeSocialLink = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  // Social links must be strictly HTTPS
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
};
