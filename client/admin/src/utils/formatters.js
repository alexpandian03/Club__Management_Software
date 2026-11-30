/**
 * Financial & Date Formatting Utilities
 *
 * Invariants:
 * 1. Strictly integer paise: never store or transfer floating-point rupee values.
 * 2. parseRupeesToPaise uses pure string parsing and integer arithmetic (no floating-point multiplication).
 * 3. Dates are formatted in the club's canonical timezone: Asia/Kolkata.
 */

/**
 * Formats integer paise into localized Indian Rupees string (e.g. ₹ 10,000 or ₹ 10,000.50).
 * If the paise is a whole rupee amount, decimals are omitted; otherwise 2 decimals are shown.
 * @param {number} paise Non-negative integer paise.
 * @returns {string} Formatted currency string with ₹ symbol.
 */
export const formatCurrency = (paise) => {
  if (typeof paise !== 'number' || !Number.isInteger(paise) || paise < 0) {
    throw new Error('Invalid paise amount: must be a non-negative integer.');
  }

  const rupees = paise / 100;
  const hasDecimals = paise % 100 !== 0;

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2
  }).format(rupees);

  // Standardize single space after ₹ symbol for consistent typography
  return formatted.replace(/^₹\s*/, '₹ ');
};

/**
 * Formats integer paise into localized Indian Rupees string with strictly 2 decimals (e.g. ₹ 10,000.00).
 * Used for receipts, payment forms, and precise ledger entries.
 * @param {number} paise Non-negative integer paise.
 * @returns {string} Formatted currency string with ₹ symbol and 2 decimals.
 */
export const formatCurrencyWithDecimals = (paise) => {
  if (typeof paise !== 'number' || !Number.isInteger(paise) || paise < 0) {
    throw new Error('Invalid paise amount: must be a non-negative integer.');
  }

  const rupees = paise / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(rupees);

  return formatted.replace(/^₹\s*/, '₹ ');
};

/**
 * Formats derived integer paise amounts which may be negative (e.g. net balance, project profit/loss).
 * Negative amounts are prefixed with "- " (e.g. - ₹ 2,500).
 *
 * @param {number} paise Signed integer paise.
 * @returns {string} Formatted currency string.
 */
export const formatDerivedCurrency = (paise) => {
  if (typeof paise !== 'number' || !Number.isInteger(paise)) {
    throw new Error('Invalid paise amount: must be an integer.');
  }

  if (paise < 0) {
    return `- ${formatCurrency(Math.abs(paise))}`;
  }

  return formatCurrency(paise);
};

/**
 * Parses user rupee input (e.g. "10,000", "₹ 10,000.50", "99.5") into exact integer paise.
 * Uses strict regex and integer addition to eliminate any floating-point arithmetic.
 *
 * @param {string|number} input Rupee representation.
 * @returns {number} Non-negative integer paise.
 * @throws {Error} If input is invalid, negative, or contains > 2 decimal digits.
 */
export const parseRupeesToPaise = (input) => {
  if (input === null || input === undefined) {
    throw new Error('Rupee amount is required.');
  }

  let cleanStr = String(input).trim();
  if (!cleanStr) {
    throw new Error('Rupee amount cannot be empty.');
  }

  // Strip leading currency symbols (₹, Rs, Rs.) and thousands separators
  cleanStr = cleanStr.replace(/^(₹|Rs\.?)\s*/i, '').trim().replace(/,/g, '');

  // Validate: non-negative number with at most 2 decimal digits
  if (!/^\d+(\.\d{1,2})?$/.test(cleanStr)) {
    throw new Error('Invalid rupee format: must be a non-negative number with at most 2 decimal places.');
  }

  const [rupeeStr, decimalStr = ''] = cleanStr.split('.');

  const rupeePart = parseInt(rupeeStr, 10);
  if (Number.isNaN(rupeePart) || rupeePart < 0) {
    throw new Error('Invalid rupee part.');
  }

  let decimalPaise = 0;
  if (decimalStr.length === 1) {
    decimalPaise = parseInt(decimalStr, 10) * 10;
  } else if (decimalStr.length === 2) {
    decimalPaise = parseInt(decimalStr, 10);
  }

  return rupeePart * 100 + decimalPaise;
};

/**
 * Formats a Date object or ISO string into canonical Asia/Kolkata date (e.g. "17 Nov 2026").
 * @param {Date|string|number} date Date representation.
 * @returns {string} Formatted date.
 */
export const formatDate = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(d);
};

/**
 * Formats a Date object or ISO string into canonical Asia/Kolkata date & time (e.g. "17 Nov 2026, 03:30 PM").
 * @param {Date|string|number} date Date representation.
 * @returns {string} Formatted date & time.
 */
export const formatDateTime = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
};

export { amountInWords } from './numberToWords.js';

/**
 * Formats a 10-digit Indian mobile number with 5+5 grouping (e.g. "98400 00001") for display only.
 * Strips leading +91 or 0 prefix if present. If phone cannot be parsed as 10 digits, returns raw input.
 *
 * @param {string} phone
 * @returns {string}
 */
export const formatPhoneNumber = (phone) => {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  // If 12 digits starting with 91, take last 10
  if (digits.length === 12 && digits.startsWith('91')) {
    const ten = digits.slice(2);
    return `${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  // If 11 digits starting with 0, take last 10
  if (digits.length === 11 && digits.startsWith('0')) {
    const ten = digits.slice(1);
    return `${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  // If standard 10 digits
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return String(phone);
};

