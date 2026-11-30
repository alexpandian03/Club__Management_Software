import {
  findSubscriptions,
  findSubscriptionById,
  findSubscriptionByMemberAndPlan,
  createSubscriptions
} from '../repositories/subscriptionRepository.js';
import { findSubscriptionPlanById } from '../repositories/subscriptionPlanRepository.js';
import { findMemberById } from '../repositories/memberRepository.js';
import { findPaymentsBySubscriptionId } from '../repositories/paymentRepository.js';
import { findReversalsByPaymentIds } from '../repositories/paymentReversalRepository.js';
import { withTransaction } from '../utils/transactionHelper.js';
import {
  attachDerivedSubscriptionFields,
  recomputeSubscriptionStatus,
  computeIsOverdue
} from './subscriptionStatus.js';
export { reconcileSubscription } from './reconciliationService.js';

export const listSubscriptions = async (query = {}, now = new Date()) => {
  const { page = 1, limit = 25, memberId, planId, fiscalYear, status, overdue } = query;

  const filter = {};
  if (memberId) filter.memberId = memberId;
  if (planId) filter.planId = planId;
  if (fiscalYear) filter.fiscalYear = fiscalYear;
  if (status) filter.status = status;
  if (overdue !== undefined) filter.overdue = overdue;

  const { data, total } = await findSubscriptions(
    filter,
    {
      page,
      limit,
      sort: { createdAt: -1 }
    },
    now
  );

  return {
    subscriptions: data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const getSubscriptionById = async (id, now = new Date()) => {
  const subscription = await findSubscriptionById(id);
  if (!subscription) {
    const err = new Error('Subscription not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const member = subscription.memberId;
  const derived = attachDerivedSubscriptionFields(subscription, member, now);

  const rawPayments = await findPaymentsBySubscriptionId(subscription._id);
  const paymentIds = rawPayments.map((p) => p._id);
  const reversals = await findReversalsByPaymentIds(paymentIds);
  const reversalMap = new Map(reversals.map((r) => [String(r.originalPaymentId), r]));

  const payments = rawPayments.map((p) => {
    const reversal = reversalMap.get(String(p._id));
    return {
      ...p,
      reversed: !!reversal,
      reversal: reversal
        ? {
            reversalVoucherNumber: reversal.reversalVoucherNumber,
            reversalDate: reversal.reversalDate,
            reason: reversal.reason
          }
        : null
    };
  });

  return {
    ...derived,
    member: member
      ? {
          _id: member._id,
          firstName: member.firstName,
          lastName: member.lastName,
          phone: member.phone,
          email: member.email,
          status: member.status
        }
      : null,
    payments
  };
};

export const assignSubscriptions = async (payload, userId) => {
  const { planId, memberIds, dueDate, startDate, endDate, amountPayable } = payload;

  // 1. Fetch Subscription Plan
  const plan = await findSubscriptionPlanById(planId);
  if (!plan) {
    const err = new Error('Subscription plan not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (!plan.isActive) {
    const err = new Error('Cannot assign an inactive or retired subscription plan');
    err.statusCode = 422;
    err.code = 'SUBSCRIPTION_PLAN_INACTIVE';
    throw err;
  }

  // 2. Execute assignment within an isolated ACID transaction (all-or-nothing on unexpected error)
  const result = await withTransaction(async (session) => {
    const createdDocs = [];
    const skipped = [];

    for (const memberId of memberIds) {
      const member = await findMemberById(memberId, session);

      // Guard: Member must exist
      if (!member) {
        skipped.push({
          memberId: String(memberId),
          reason: 'Member not found'
        });
        continue;
      }

      // Guard: Only members whose status is not Deactivated
      if (member.status === 'Deactivated') {
        skipped.push({
          memberId: String(memberId),
          name: `${member.firstName} ${member.lastName}`.trim(),
          reason: 'Member is deactivated and cannot receive new subscriptions'
        });
        continue;
      }

      // Guard: Unique memberId + planId (skip duplicates already assigned)
      const existing = await findSubscriptionByMemberAndPlan(member._id, plan._id, session);
      if (existing) {
        skipped.push({
          memberId: String(memberId),
          name: `${member.firstName} ${member.lastName}`.trim(),
          reason: 'Member is already assigned to this subscription plan'
        });
        continue;
      }

      // Build subscription snapshot from plan
      const subscriptionPayload = {
        memberId: member._id,
        planId: plan._id,
        title: plan.title,
        fiscalYear: plan.fiscalYear,
        amountPayable: amountPayable || plan.amountPayable,
        amountPaid: 0,
        startDate: startDate || plan.startDate,
        endDate: endDate || plan.endDate,
        dueDate: dueDate || plan.endDate,
        createdBy: userId,
        updatedBy: userId
      };

      const [created] = await createSubscriptions([subscriptionPayload], session);
      createdDocs.push({
        subscription: created.toObject(),
        member
      });
    }

    return { createdDocs, skipped };
  });

  // 3. Format created subscriptions with dynamically derived fields
  const now = new Date();
  const createdWithDerived = result.createdDocs.map(({ subscription, member }) => {
    const balance = subscription.amountPayable - subscription.amountPaid;
    const status = recomputeSubscriptionStatus(subscription, member, now);
    const isOverdue = computeIsOverdue(subscription, now);

    return {
      ...subscription,
      balance,
      status,
      isOverdue,
      member: {
        _id: member._id,
        firstName: member.firstName,
        lastName: member.lastName,
        phone: member.phone,
        email: member.email,
        status: member.status
      }
    };
  });

  return {
    created: createdWithDerived,
    skipped: result.skipped
  };
};
