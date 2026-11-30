/**
 * Canonical Transaction Categories for Club Management Software
 * Single functional source of truth: docs/PRD.md Section 4.6 & Section 6.3
 */

export const INCOME_CATEGORIES = Object.freeze([
  'Subscription',
  'Project',
  'Sponsorship',
  'Donation',
  'Other Income'
]);

export const EXPENSE_CATEGORIES = Object.freeze([
  'Project',
  'Meeting',
  'Event & Administration',
  'Travel & Marketing',
  'Other Expense'
]);

/**
 * All unique canonical categories across both types (9 categories)
 */
export const ALL_TRANSACTION_CATEGORIES = Object.freeze([
  'Subscription',
  'Project',
  'Sponsorship',
  'Donation',
  'Meeting',
  'Event & Administration',
  'Travel & Marketing',
  'Other Income',
  'Other Expense'
]);

/**
 * Categories allowed for manual income entries (Subscription is strictly reserved for auto-generated payments)
 */
export const MANUAL_INCOME_CATEGORIES = Object.freeze(
  INCOME_CATEGORIES.filter((cat) => cat !== 'Subscription')
);

/**
 * Categories allowed for manual expense entries
 */
export const MANUAL_EXPENSE_CATEGORIES = EXPENSE_CATEGORIES;

/**
 * Validates whether a category is valid for a given transaction type
 */
export const isValidCategoryForType = (category, type) => {
  if (type === 'Income') {
    return INCOME_CATEGORIES.includes(category);
  }
  if (type === 'Expense') {
    return EXPENSE_CATEGORIES.includes(category);
  }
  return false;
};
