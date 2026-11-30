/**
 * Pure Subscription Status Evaluation Module
 * Single Source of Truth: AGENTS.md Section 3 & docs/PRD.md Section 4.2
 *
 * Strict Precedence:
 * 1. Inactive (if associated member.status === 'Deactivated')
 * 2. Expired (if current date > endDate in Asia/Kolkata AND balance > 0)
 * 3. Active (if balance <= 0; fully paid subscriptions remain Active past endDate)
 * 4. Partial (if amountPaid > 0 AND balance > 0)
 * 5. Pending (if amountPaid === 0)
 */

/**
 * Pure function to compute subscription status.
 *
 * @param {object} subscription - Subscription document or plain object
 * @param {object} [member] - Associated Member document or plain object
 * @param {Date|number|string} [now=new Date()] - Evaluation time boundary
 * @returns {'Inactive'|'Expired'|'Active'|'Partial'|'Pending'}
 */
export const recomputeSubscriptionStatus = (subscription, member = null, now = new Date()) => {
  // Precedence 1: Inactive if member.status === 'Deactivated'
  if (member && member.status === 'Deactivated') {
    return 'Inactive';
  }

  const amountPayable = subscription.amountPayable || 0;
  const amountPaid = subscription.amountPaid || 0;
  const balance = amountPayable - amountPaid;

  const nowDate = now instanceof Date ? now : new Date(now);
  const endDate = subscription.endDate instanceof Date ? subscription.endDate : new Date(subscription.endDate);

  // Precedence 2: Expired if now > endDate in Asia/Kolkata AND balance > 0
  if (nowDate.getTime() > endDate.getTime() && balance > 0) {
    return 'Expired';
  }

  // Precedence 3: Active if balance <= 0 (fully paid subscriptions remain Active past endDate)
  if (balance <= 0) {
    return 'Active';
  }

  // Precedence 4: Partial if amountPaid > 0 AND balance > 0
  if (amountPaid > 0 && balance > 0) {
    return 'Partial';
  }

  // Precedence 5: Pending if amountPaid === 0
  return 'Pending';
};

/**
 * Pure function to compute whether subscription payment is overdue.
 * For display/badging only; does not affect status precedence.
 *
 * @param {object} subscription - Subscription document or plain object
 * @param {Date|number|string} [now=new Date()] - Evaluation time boundary
 * @returns {boolean}
 */
export const computeIsOverdue = (subscription, now = new Date()) => {
  const amountPayable = subscription.amountPayable || 0;
  const amountPaid = subscription.amountPaid || 0;
  const balance = amountPayable - amountPaid;

  if (balance <= 0) {
    return false;
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const dueDate = subscription.dueDate instanceof Date ? subscription.dueDate : new Date(subscription.dueDate);

  return nowDate.getTime() > dueDate.getTime();
};

/**
 * Attaches dynamically derived fields (balance, status, isOverdue) to a subscription object.
 * Invariant: These fields are NEVER stored in MongoDB.
 *
 * @param {object} subscription
 * @param {object} [member]
 * @param {Date|number|string} [now=new Date()]
 * @returns {object}
 */
export const attachDerivedSubscriptionFields = (subscription, member = null, now = new Date()) => {
  const amountPayable = subscription.amountPayable || 0;
  const amountPaid = subscription.amountPaid || 0;
  const balance = Math.max(0, amountPayable - amountPaid);
  const status = recomputeSubscriptionStatus(subscription, member, now);
  const isOverdue = computeIsOverdue(subscription, now);

  return {
    ...subscription,
    balance,
    status,
    isOverdue
  };
};

/**
 * MongoDB Aggregation Expression mirroring the pure JS status precedence function.
 * Evaluates inside MongoDB during queries and filtering.
 *
 * @param {Date|number|string} [now=new Date()]
 * @returns {object} MongoDB expression
 */
export const buildSubscriptionDerivedStatusExpr = (now = new Date()) => {
  const nowDate = now instanceof Date ? now : new Date(now);

  return {
    $switch: {
      branches: [
        // 1. Inactive: if member.status === 'Deactivated'
        {
          case: { $eq: ['$member.status', 'Deactivated'] },
          then: 'Inactive'
        },
        // 2. Expired: if now > endDate AND balance > 0 (amountPaid < amountPayable)
        {
          case: {
            $and: [
              { $gt: [nowDate, '$endDate'] },
              { $lt: ['$amountPaid', '$amountPayable'] }
            ]
          },
          then: 'Expired'
        },
        // 3. Active: if amountPaid >= amountPayable (balance <= 0)
        {
          case: { $gte: ['$amountPaid', '$amountPayable'] },
          then: 'Active'
        },
        // 4. Partial: if amountPaid > 0 AND amountPaid < amountPayable (balance > 0)
        {
          case: {
            $and: [
              { $gt: ['$amountPaid', 0] },
              { $lt: ['$amountPaid', '$amountPayable'] }
            ]
          },
          then: 'Partial'
        }
      ],
      default: 'Pending'
    }
  };
};

/**
 * MongoDB Aggregation Expression mirroring computeIsOverdue.
 *
 * @param {Date|number|string} [now=new Date()]
 * @returns {object} MongoDB expression
 */
export const buildSubscriptionIsOverdueExpr = (now = new Date()) => {
  const nowDate = now instanceof Date ? now : new Date(now);

  return {
    $and: [
      { $gt: [nowDate, '$dueDate'] },
      { $lt: ['$amountPaid', '$amountPayable'] }
    ]
  };
};
