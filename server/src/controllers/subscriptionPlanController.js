import {
  listSubscriptionPlans,
  getSubscriptionPlanById,
  createSubscriptionPlan,
  updateSubscriptionPlan
} from '../dal/services/subscriptionPlanService.js';

export const handleListSubscriptionPlans = async (req, res, next) => {
  try {
    const result = await listSubscriptionPlans(req.query);
    return res.status(200).json({
      success: true,
      data: result.plans,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetSubscriptionPlan = async (req, res, next) => {
  try {
    const plan = await getSubscriptionPlanById(req.params.id);
    return res.status(200).json({
      success: true,
      data: plan
    });
  } catch (err) {
    next(err);
  }
};

export const handleCreateSubscriptionPlan = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const plan = await createSubscriptionPlan(req.body, userId);
    return res.status(201).json({
      success: true,
      data: plan
    });
  } catch (err) {
    next(err);
  }
};

export const handleUpdateSubscriptionPlan = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const updated = await updateSubscriptionPlan(req.params.id, req.body, userId);
    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};
