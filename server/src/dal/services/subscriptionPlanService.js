import {
  findSubscriptionPlans,
  findSubscriptionPlanById,
  createSubscriptionPlan as repoCreateSubscriptionPlan,
  updateSubscriptionPlanById
} from '../repositories/subscriptionPlanRepository.js';

export const listSubscriptionPlans = async (query = {}) => {
  const { page = 1, limit = 25, fiscalYear, isActive, search } = query;
  const filter = {};

  if (fiscalYear) {
    filter.fiscalYear = fiscalYear;
  }

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.title = { $regex: escaped, $options: 'i' };
  }

  const skip = (page - 1) * limit;
  const { data, total } = await findSubscriptionPlans(filter, {
    skip,
    limit,
    sort: { createdAt: -1 }
  });

  return {
    plans: data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
};

export const getSubscriptionPlanById = async (id) => {
  const plan = await findSubscriptionPlanById(id);
  if (!plan) {
    const err = new Error('Subscription plan not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return plan;
};

export const createSubscriptionPlan = async (data, userId) => {
  const payload = {
    ...data,
    createdBy: userId,
    updatedBy: userId
  };

  return repoCreateSubscriptionPlan(payload);
};

export const updateSubscriptionPlan = async (id, data, userId) => {
  const existing = await findSubscriptionPlanById(id);
  if (!existing) {
    const err = new Error('Subscription plan not found');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const payload = {
    ...data,
    updatedBy: userId
  };

  // Note: Updating a plan updates the template definition only;
  // Existing subscriptions hold their snapshot and are never altered.
  return updateSubscriptionPlanById(id, payload);
};
