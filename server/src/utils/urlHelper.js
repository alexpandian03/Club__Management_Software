/**
 * Resolves the configured Admin Portal base URL from environment variables.
 * Never falls back to localhost in production.
 */
export const getAdminBaseUrl = () => {
  const configured = process.env.ADMIN_URL || process.env.CLIENT_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/$/, '');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_URL environment variable is required in production.');
  }
  return 'http://localhost:5173';
};

/**
 * Builds the CORS allowed origins list from ADMIN_URL, WEBSITE_URL, and optional CORS_ORIGINS.
 * Localhost fallbacks are only included outside production.
 */
export const getAllowedCorsOrigins = () => {
  const origins = new Set();

  const addOrigin = (val) => {
    if (!val || typeof val !== 'string') return;
    const trimmed = val.trim().replace(/\/$/, '');
    if (trimmed) origins.add(trimmed);
  };

  addOrigin(process.env.ADMIN_URL);
  addOrigin(process.env.WEBSITE_URL);
  addOrigin(process.env.CLIENT_URL);

  if (process.env.CORS_ORIGINS) {
    process.env.CORS_ORIGINS.split(',').forEach(addOrigin);
  }

  if (process.env.NODE_ENV !== 'production' && origins.size === 0) {
    origins.add('http://localhost:5173');
    origins.add('http://localhost:5174');
  }

  return Array.from(origins);
};
