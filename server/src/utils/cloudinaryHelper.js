/**
 * Shared Cloudinary URL validation helper
 * Enforces that all media/document URLs belong to the club's configured Cloudinary cloud account
 * and reside under approved resource paths (image, raw, video).
 */

export const getCloudinaryCloudName = () => {
  return process.env.CLOUDINARY_CLOUD_NAME || 'myclub';
};

export const getCloudinaryBaseUrl = () => {
  return `https://res.cloudinary.com/${getCloudinaryCloudName()}/`;
};

/**
 * Validates that a URL is a valid HTTPS Cloudinary URL belonging to the configured cloud name,
 * with an approved resource path (image, raw, or video).
 *
 * @param {string} url - The URL to validate
 * @returns {boolean} True if valid, false otherwise
 */
export const isValidCloudinaryUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const cloudName = getCloudinaryCloudName();
  const prefix = `https://res.cloudinary.com/${cloudName}/`;
  if (!url.startsWith(prefix)) return false;

  const remainder = url.slice(prefix.length);
  return /^(image|raw|video)\//.test(remainder);
};
