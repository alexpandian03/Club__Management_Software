/**
 * Regex Helper Utilities
 *
 * Provides safe escaping for user-supplied search strings to prevent
 * ReDoS (Regular Expression Denial of Service) and regex syntax injection attacks.
 */

/**
 * Escapes regex special characters in user input.
 * Characters escaped: . * + ? ^ $ { } ( ) | [ ] \
 *
 * @param {string} str - Raw user input
 * @returns {string} Sanitized string safe for new RegExp() or MongoDB $regex
 */
export const escapeRegex = (str) => {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
