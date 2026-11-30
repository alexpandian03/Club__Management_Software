import express from 'express';
import {
  handleListSubscriptions,
  handleGetSubscription,
  handleAssignSubscriptions
} from '../controllers/subscriptionController.js';
import {
  recordSubscriptionPayment,
  listSubscriptionPayments
} from '../controllers/paymentController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import {
  assignSubscriptionSchema,
  subscriptionIdParamSchema,
  listSubscriptionsQuerySchema
} from '../validators/subscriptionValidators.js';
import {
  createPaymentBodySchema,
  listSubscriptionPaymentsQuerySchema
} from '../validators/paymentValidators.js';

const router = express.Router();

router.use(authenticate, mustChangePasswordGate);

router.get(
  '/',
  requirePermission('subscriptions:read'),
  validate(listSubscriptionsQuerySchema, 'query'),
  handleListSubscriptions
);

router.get(
  '/:id',
  requirePermission('subscriptions:read'),
  validate(subscriptionIdParamSchema, 'params'),
  handleGetSubscription
);

router.post(
  '/',
  requirePermission('subscriptions:manage'),
  validate(assignSubscriptionSchema),
  handleAssignSubscriptions
);

// Payment endpoints scoped to subscription (Prompt Item 1 & 3)
router.post(
  '/:id/payments',
  requirePermission('payments:create'),
  validate(subscriptionIdParamSchema, 'params'),
  validate(createPaymentBodySchema, 'body'),
  recordSubscriptionPayment
);

router.get(
  '/:id/payments',
  requirePermission('payments:read'),
  validate(subscriptionIdParamSchema, 'params'),
  validate(listSubscriptionPaymentsQuerySchema, 'query'),
  listSubscriptionPayments
);

export default router;
