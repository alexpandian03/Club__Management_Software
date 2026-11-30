import {
  listSubscriptions,
  getSubscriptionById,
  assignSubscriptions
} from '../dal/services/subscriptionService.js';

export const handleListSubscriptions = async (req, res, next) => {
  try {
    const result = await listSubscriptions(req.query);
    return res.status(200).json({
      success: true,
      data: result.subscriptions,
      meta: result.meta
    });
  } catch (err) {
    next(err);
  }
};

export const handleGetSubscription = async (req, res, next) => {
  try {
    const subscription = await getSubscriptionById(req.params.id);
    return res.status(200).json({
      success: true,
      data: subscription
    });
  } catch (err) {
    next(err);
  }
};

export const handleAssignSubscriptions = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.userId;
    const result = await assignSubscriptions(req.body, userId);
    return res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};
