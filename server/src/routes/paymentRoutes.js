import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { mustChangePasswordGate } from '../middleware/mustChangePassword.js';
import { validate } from '../middleware/validate.js';
import { resendReceiptLimiter } from '../middleware/rateLimiter.js';
import {
  paymentIdParamSchema,
  listPaymentsQuerySchema,
  reversePaymentBodySchema
} from '../validators/paymentValidators.js';
import * as paymentController from '../controllers/paymentController.js';

const router = Router();

router.use(authenticate, mustChangePasswordGate);

// List payments across subscriptions (payments:read)
router.get(
  '/',
  requirePermission('payments:read'),
  validate(listPaymentsQuerySchema, 'query'),
  paymentController.listPayments
);

// Get printable receipt data (payments:read)
router.get(
  '/:id/receipt',
  requirePermission('payments:read'),
  validate(paymentIdParamSchema, 'params'),
  paymentController.getReceipt
);

// Resend receipt email (payments:read + Super Admin or Accounts Manager, rate limited)
router.post(
  '/:id/resend-receipt',
  requirePermission('payments:read'),
  resendReceiptLimiter,
  validate(paymentIdParamSchema, 'params'),
  paymentController.resendReceipt
);

// Execute full payment reversal (payments:reverse)
router.post(
  '/:id/reverse',
  requirePermission('payments:reverse'),
  validate(paymentIdParamSchema, 'params'),
  validate(reversePaymentBodySchema, 'body'),
  paymentController.reversePayment
);

export default router;
