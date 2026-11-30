/**
 * Canonical Transaction Categories & Payment Modes
 * Single functional source of truth: docs/PRD.md & docs/API.md Section 6.11
 */

export const MANUAL_INCOME_CATEGORIES = Object.freeze([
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

export const ALL_MANUAL_CATEGORIES = Object.freeze([
  'Project',
  'Sponsorship',
  'Donation',
  'Meeting',
  'Event & Administration',
  'Travel & Marketing',
  'Other Income',
  'Other Expense'
]);

export const ALL_CATEGORIES_WITH_SUBSCRIPTION = Object.freeze([
  'Subscription',
  ...ALL_MANUAL_CATEGORIES
]);

export const PAYMENT_MODES = Object.freeze([
  'Cash',
  'Bank Transfer',
  'Cheque',
  'UPI',
  'Other'
]);
