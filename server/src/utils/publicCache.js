import crypto from 'crypto';

/**
 * Whitelist of permitted query parameters per public endpoint tag.
 * Any query parameter not in this list is strictly ignored during cache key generation,
 * preventing cache poisoning and unbounded memory growth from junk parameters.
 */
export const KNOWN_QUERY_PARAMS = {
  settings: [],
  members: ['limit', 'page', 'search'],
  projects: ['limit', 'page', 'status'],
  meetings: ['limit', 'page'],
  news: ['category', 'limit', 'page', 'search'],
  pages: []
};

/**
 * Single-Instance In-Memory Public Cache Singleton
 *
 * Constraints & Invariants:
 * - Single instance only: Runs in Node.js process memory for the single club instance.
 * - Stores already-whitelisted and sanitized response payloads (never raw Mongoose documents).
 * - Keyed by the normalized request URL (base path + sorted whitelist query parameters only).
 * - Capped at 500 entries with FIFO/LRU eviction of the oldest entry.
 * - Fallback TTL of 60 seconds.
 * - Explicit invalidation by tag triggered by administrative mutations in the service layer.
 */
class PublicMemoryCache {
  constructor(maxSize = 500) {
    this.store = new Map();
    this.maxSize = maxSize;
  }

  get size() {
    return this.store.size;
  }

  /**
   * Generates a stable ETag from the serialized payload
   */
  generateETag(payload) {
    const jsonString = JSON.stringify(payload);
    return crypto.createHash('sha1').update(jsonString).digest('hex');
  }

  /**
   * Retrieves a cached item if not expired
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry;
  }

  /**
   * Stores a payload in the cache with associated tags, enforcing the 500-entry hard cap.
   * If the cache is full, the oldest entry (first insertion in Map) is evicted.
   */
  set(key, payload, tag, ttlMs = 60000) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    const etag = this.generateETag(payload);
    this.store.set(key, {
      payload,
      tag,
      etag,
      expiresAt: Date.now() + ttlMs
    });
    return etag;
  }

  /**
   * Invalidates all cache entries matching a specific tag
   * (e.g. 'members', 'projects', 'meetings', 'news', 'pages', 'settings')
   */
  invalidateByTag(tag) {
    for (const [key, entry] of this.store.entries()) {
      if (entry.tag === tag) {
        this.store.delete(key);
      }
    }
  }

  /**
   * Clears entire cache (used in testing)
   */
  clear() {
    this.store.clear();
  }
}

// Global Singleton Instance (maxSize = 500)
export const publicCache = new PublicMemoryCache(500);

export const invalidateCacheByTag = (tag) => {
  publicCache.invalidateByTag(tag);
};

export const clearPublicCache = () => {
  publicCache.clear();
};

export const getPublicCacheSize = () => {
  return publicCache.size;
};

/**
 * Builds a normalized, canonical cache key for an incoming request.
 * - Extracts the base URL path (stripping raw query strings).
 * - Filters query parameters against the endpoint's known whitelist.
 * - Sorts allowed parameters alphabetically.
 * - Discards any unknown / junk parameters.
 */
export const buildNormalizedCacheKey = (req, tag, customAllowedParams = null) => {
  const originalUrl = req.originalUrl || req.url || '';
  const urlPath = originalUrl.split('?')[0];

  const allowed = customAllowedParams !== null
    ? customAllowedParams
    : (KNOWN_QUERY_PARAMS[tag] || []);

  const sortedAllowed = [...allowed].sort();
  const searchParams = new URLSearchParams();

  const query = req.query || {};
  for (const param of sortedAllowed) {
    const val = query[param];
    if (val !== undefined && val !== null && val !== '') {
      searchParams.set(param, String(val).trim());
    }
  }

  const qs = searchParams.toString();
  return qs ? `${urlPath}?${qs}` : urlPath;
};

/**
 * Express Middleware for Public Caching
 * Sets Cache-Control: public, max-age=30, calculates ETag, and returns 304 on If-None-Match match.
 */
export const publicCacheMiddleware = (tag, allowedParams = null) => {
  return (req, res, next) => {
    if (req.method !== 'GET') {
      return next();
    }

    const cacheKey = buildNormalizedCacheKey(req, tag, allowedParams);
    const cached = publicCache.get(cacheKey);

    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.setHeader('ETag', `"${cached.etag}"`);

      const ifNoneMatch = req.headers['if-none-match'];
      if (ifNoneMatch && (ifNoneMatch === `"${cached.etag}"` || ifNoneMatch === cached.etag)) {
        return res.status(304).end();
      }

      return res.status(200).json(cached.payload);
    }

    // Intercept res.json to capture and cache already-whitelisted payload
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode === 200 && body && body.success) {
        const etag = publicCache.set(cacheKey, body, tag, 60000);
        res.setHeader('Cache-Control', 'public, max-age=30');
        res.setHeader('ETag', `"${etag}"`);

        const ifNoneMatch = req.headers['if-none-match'];
        if (ifNoneMatch && (ifNoneMatch === `"${etag}"` || ifNoneMatch === etag)) {
          return res.status(304).end();
        }
      }
      return originalJson(body);
    };

    next();
  };
};
