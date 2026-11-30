import {
  findSubscriptionById,
  countSubscriptions,
  findAllSubscriptionIds
} from '../repositories/subscriptionRepository.js';
import { findPaymentsBySubscriptionId } from '../repositories/paymentRepository.js';
import { findReversalsByPaymentIds } from '../repositories/paymentReversalRepository.js';

/**
 * Reconciles a single subscription (REPORT-ONLY):
 * Checks that `amountPaid` on the subscription equals the sum of payments that have NO PaymentReversal.
 * Strictly read-only; never mutates subscriptions, payments, or ledger entries.
 *
 * @param {string|import('mongoose').Types.ObjectId} subscriptionId
 * @returns {Promise<object>} Reconciliation outcome
 */
export const reconcileSubscription = async (subscriptionId) => {
  const subscription = await findSubscriptionById(subscriptionId);
  if (!subscription) {
    const err = new Error('Subscription not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const payments = await findPaymentsBySubscriptionId(subscription._id);
  const paymentIds = payments.map((p) => p._id);
  const reversals = await findReversalsByPaymentIds(paymentIds);
  const reversedPaymentIds = new Set(reversals.map((r) => String(r.originalPaymentId)));

  const activePayments = payments.filter((p) => !reversedPaymentIds.has(String(p._id)));
  const expectedAmountPaid = activePayments.reduce((sum, p) => sum + p.amount, 0);
  const matches = subscription.amountPaid === expectedAmountPaid;

  return {
    subscriptionId: subscription._id,
    title: subscription.title,
    matches,
    amountPaid: subscription.amountPaid,
    expectedAmountPaid,
    difference: subscription.amountPaid - expectedAmountPaid,
    totalPayments: payments.length,
    activePayments: activePayments.length,
    reversedPayments: reversals.length
  };
};

/**
 * Reconciles all subscriptions in the system.
 * Used by CLI integrity scripts (`npm run reconcile`).
 */
export const reconcileAllSubscriptions = async () => {
  const total = await countSubscriptions();
  const allSubscriptions = await findAllSubscriptionIds();

  const results = [];
  let matchedCount = 0;
  let mismatchedCount = 0;

  for (const sub of allSubscriptions) {
    const outcome = await reconcileSubscription(sub._id);
    results.push(outcome);
    if (outcome.matches) {
      matchedCount++;
    } else {
      mismatchedCount++;
    }
  }

  return {
    total,
    matchedCount,
    mismatchedCount,
    isHealthy: mismatchedCount === 0,
    results
  };
};
