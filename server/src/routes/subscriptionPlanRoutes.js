import express from 'express';
import {
  handleListSubscriptionPlans,
  handleGetSubscriptionPlan,
  handleCreateSubscriptionPlan,
  handleUpdateSubscriptionPlan
} from '../controllers/subscriptionPlanController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  createSubscriptionPlanSchema,
  updateSubscriptionPlanSchema,
  planIdParamSchema,
  listSubscriptionPlansQuerySchema
} from '../validators/subscriptionPlanValidators.js';

const router = express.Router();

router.use(authenticate, mustChangePasswordGate);

router.get(
  '/',
  requirePermission('subscriptions:read'),
  validate(listSubscriptionPlansQuerySchema, 'query'),
  handleListSubscriptionPlans
);

router.get(
  '/:id',
  requirePermission('subscriptions:read'),
  validate(planIdParamSchema, 'params'),
  handleGetSubscriptionPlan
);

router.post(
  '/',
  requirePermission('subscriptions:manage'),
  validate(createSubscriptionPlanSchema),
  handleCreateSubscriptionPlan
);

router.put(
  '/:id',
  requirePermission('subscriptions:manage'),
  validate(planIdParamSchema, 'params'),
  validate(updateSubscriptionPlanSchema),
  handleUpdateSubscriptionPlan
);

export default router;
